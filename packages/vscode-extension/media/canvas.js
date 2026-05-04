(function(){
'use strict';
const vsc=acquireVsCodeApi();
let doc={nodes:[],edges:[]};
let fileContents={};
let renderedContents={};
let T={x:0,y:0,s:1};
const sel=new Set();
let mode='idle'; // idle panning dragging resizing connecting
let panS=null,dragS=null,resS=null,conS=null;
let editId=null;

const container=document.getElementById('container');
const world=document.getElementById('world');
const edgeSvg=document.getElementById('edges-svg');
const prevLine=document.getElementById('prev-line');
const emptyEl=document.getElementById('empty');
const zoomEl=document.getElementById('zoom');

function uid(){return 'n'+Date.now().toString(36)+Math.random().toString(36).slice(2,6)}

function scr2can(sx,sy){
  const r=container.getBoundingClientRect();
  return{x:(sx-r.left-T.x)/T.s,y:(sy-r.top-T.y)/T.s};
}

function applyT(){
  world.style.transform='translate('+T.x+'px,'+T.y+'px) scale('+T.s+')';
  zoomEl.textContent=Math.round(T.s*100)+'%';
}

function clamp(v,lo,hi){return Math.max(lo,Math.min(hi,v))}

// ---- render ----
function render(){
  renderNodes();
  renderEdges();
  emptyEl.style.display=(doc.nodes||[]).length===0?'flex':'none';
}

function renderNodes(){
  const existing=new Map();
  for(const el of world.querySelectorAll('.node')) existing.set(el.dataset.id,el);
  const ids=new Set((doc.nodes||[]).map(n=>n.id));
  for(const[id,el]of existing) if(!ids.has(id))el.remove();
  for(const n of(doc.nodes||[])){
    let el=existing.get(n.id);
    if(!el){el=mkNode(n);world.appendChild(el);}
    updNode(el,n);
  }
}

function mkNode(n){
  const el=document.createElement('div');
  el.className='node';
  el.dataset.id=n.id;

  const hdr=document.createElement('div');
  hdr.className='node-header';

  const typeEl=document.createElement('span');
  typeEl.className='node-type';
  const titleEl=document.createElement('span');
  titleEl.className='node-title';
  const editBtn=document.createElement('button');
  editBtn.className='node-edit';
  editBtn.innerHTML='&#9998;';
  editBtn.title='Edit';
  editBtn.style.display='none';
  editBtn.addEventListener('click',e=>{e.stopPropagation();if(editId===n.id)stopEdit(n.id);else startEdit(n.id);});

  const del=document.createElement('button');
  del.className='node-del';
  del.innerHTML='&times;';
  del.title='Delete';
  del.addEventListener('click',e=>{e.stopPropagation();deleteNode(n.id);});

  hdr.append(typeEl,titleEl,editBtn,del);

  const body=document.createElement('div');
  body.className='node-body';

  el.append(hdr,body);

  // ports
  for(const side of['top','right','bottom','left']){
    const p=document.createElement('div');
    p.className='port';
    p.dataset.side=side;
    p.dataset.nid=n.id;
    switch(side){
      case'top':p.style.cssText='top:0;left:50%';break;
      case'bottom':p.style.cssText='top:100%;left:50%';break;
      case'left':p.style.cssText='top:50%;left:0';break;
      case'right':p.style.cssText='top:50%;left:100%';break;
    }
    p.addEventListener('mousedown',e=>{e.stopPropagation();e.preventDefault();startConnect(n.id,side,e);});
    el.appendChild(p);
  }

  // resize handle
  const rs=document.createElement('div');
  rs.className='resize';
  rs.addEventListener('mousedown',e=>{e.stopPropagation();e.preventDefault();startResize(n.id,e);});
  el.appendChild(rs);

  titleEl.addEventListener('click',e=>{
    const node=doc.nodes.find(x=>x.id===n.id);
    if(node&&node.type==='file'){e.stopPropagation();vsc.postMessage({type:'openNote',file:node.file});}
  });

  hdr.addEventListener('mousedown',e=>{
    if(e.target===del||e.target===editBtn)return;
    e.preventDefault();e.stopPropagation();
    selectNode(n.id,!e.shiftKey);
    startDrag(n.id,e);
  });

  el.addEventListener('mousedown',e=>{
    if(e.target===del||e.target===editBtn)return;
    // only handle if clicking on el itself (not header, body, etc. — those bubble up)
    e.stopPropagation();
    if(mode!=='idle')return;
    selectNode(n.id,!e.shiftKey);
    startDrag(n.id,e);
  });

  body.addEventListener('dblclick',e=>{
    if(n.type==='text'||n.type==='file'){e.stopPropagation();startEdit(n.id);}
  });
  body.addEventListener('click',e=>{
    if(editId===n.id)return;
    const link=e.target.closest?.('.note-link[data-href]');
    if(link){e.preventDefault();e.stopPropagation();vsc.postMessage({type:'openLink',href:link.dataset.href,noteFile:n.type==='file'?n.file:null});}
  });
  body.addEventListener('keydown',e=>{
    if(editId!==n.id)return;
    if(e.key==='Enter'||e.key==='Tab'){
      e.preventDefault();
      e.stopPropagation();
      document.execCommand('insertText',false,e.key==='Tab'?'\t':'\n');
    }
    if(e.key==='Escape'){e.stopPropagation();stopEdit(n.id);}
  });
  body.addEventListener('blur',()=>stopEdit(n.id));

  return el;
}

function updNode(el,n){
  el.style.cssText=[
    'left:'+n.x+'px',
    'top:'+n.y+'px',
    'width:'+n.width+'px',
    'height:'+n.height+'px',
    n.color?'border-color:'+resolveColor(n.color):'',
  ].filter(Boolean).join(';');

  el.classList.toggle('selected',sel.has(n.id));
  el.classList.remove('node-file','node-group','node-link');

  const typeEl=el.querySelector('.node-type');
  const titleEl=el.querySelector('.node-title');
  const body=el.querySelector('.node-body');

  if(n.type==='text'){
    typeEl.textContent='\u00b6';
    titleEl.textContent=n.text?n.text.split('\n')[0].slice(0,40):'Text';
    titleEl.style.cursor='';titleEl.title='';
    if(editId!==n.id){body.contentEditable='false';body.textContent=n.text||'';}
  }else if(n.type==='file'){
    el.classList.add('node-file');
    typeEl.textContent='\ud83d\udcc4';
    const fname=(n.file||'').split('/').pop()||'Note';
    titleEl.textContent=fname+(n.subpath||'');
    titleEl.style.cursor='pointer';
    titleEl.title='Open '+fname;
    const editBtnEl=el.querySelector('.node-edit');
    if(editBtnEl){
      editBtnEl.style.display='';
      if(editId===n.id){
        editBtnEl.innerHTML='&#128190;';
        editBtnEl.title='Save';
      }else{
        editBtnEl.innerHTML='&#9998;';
        editBtnEl.title='Edit';
      }
    }
    if(editId!==n.id){
      body.contentEditable='false';
      const rendered=renderedContents[n.file];
      const raw=fileContents[n.file];
      if(rendered!=null){
        body.innerHTML='<div class="md-preview">'+rendered+'</div>';
      }else if(raw!=null){
        body.textContent=raw;
      }else{
        body.innerHTML='<em>'+esc(n.file||'')+(n.subpath?'<br>'+esc(n.subpath):'')+'</em>';
      }
    }
  }else if(n.type==='link'){
    el.classList.add('node-link');
    typeEl.textContent='\ud83d\udd17';
    titleEl.textContent=n.url||'Link';
    body.contentEditable='false';
    body.innerHTML='<em>'+esc(n.url||'')+'</em>';
  }else if(n.type==='group'){
    el.classList.add('node-group');
    typeEl.textContent='\u2b1c';
    titleEl.textContent=n.label||'Group';
  }
}

function renderEdges(){
  for(const el of edgeSvg.querySelectorAll('.eg'))el.remove();
  const nm=new Map((doc.nodes||[]).map(n=>[n.id,n]));
  for(const e of(doc.edges||[])){
    const fn=nm.get(e.fromNode),tn=nm.get(e.toNode);
    if(!fn||!tn)continue;
    const fs=e.fromSide||autoSide(fn,tn);
    const ts=e.toSide||autoSide(tn,fn);
    const fp=portPos(fn,fs),tp=portPos(tn,ts);
    const d=bezier(fp,tp,fs,ts);
    const g=svgEl('g');g.classList.add('eg');g.dataset.eid=e.id;
    const hit=svgEl('path');hit.setAttribute('d',d);hit.className='edge-hit';
    hit.title='Click to delete';
    hit.addEventListener('click',()=>{deleteEdge(e.id);});
    const line=svgEl('path');line.setAttribute('d',d);line.className='edge-line';
    if(e.color)line.style.stroke=resolveColor(e.color);
    const toEnd=e.toEnd!==undefined?e.toEnd:'arrow';
    const frEnd=e.fromEnd||'none';
    if(toEnd==='arrow')line.setAttribute('marker-end','url(#arr)');
    if(frEnd==='arrow')line.setAttribute('marker-start','url(#arr)');
    g.append(hit,line);
    if(e.label){
      const mx=(fp.x+tp.x)/2,my=(fp.y+tp.y)/2;
      const bg=svgEl('rect');
      bg.setAttribute('x',mx-30);bg.setAttribute('y',my-9);
      bg.setAttribute('width','60');bg.setAttribute('height','18');
      bg.setAttribute('rx','3');bg.className='edge-label-bg';
      const txt=svgEl('text');txt.className='edge-label';
      txt.setAttribute('x',mx);txt.setAttribute('y',my);
      txt.textContent=e.label;
      g.append(bg,txt);
    }
    edgeSvg.appendChild(g);
  }
}

function svgEl(tag){return document.createElementNS('http://www.w3.org/2000/svg',tag);}

function portPos(n,side){
  switch(side){
    case'top':return{x:n.x+n.width/2,y:n.y};
    case'bottom':return{x:n.x+n.width/2,y:n.y+n.height};
    case'left':return{x:n.x,y:n.y+n.height/2};
    case'right':return{x:n.x+n.width,y:n.y+n.height/2};
    default:return{x:n.x+n.width/2,y:n.y+n.height/2};
  }
}

function autoSide(a,b){
  const ax=a.x+a.width/2,ay=a.y+a.height/2;
  const bx=b.x+b.width/2,by=b.y+b.height/2;
  const dx=bx-ax,dy=by-ay;
  return Math.abs(dx)>Math.abs(dy)?(dx>0?'right':'left'):(dy>0?'bottom':'top');
}

function bezier(fp,tp,fs,ts){
  const cp=Math.max(60,Math.hypot(tp.x-fp.x,tp.y-fp.y)*0.35);
  const[dx1,dy1]=cpDelta(fs,cp);
  const[dx2,dy2]=cpDelta(ts,cp);
  return`M${fp.x},${fp.y} C${fp.x+dx1},${fp.y+dy1} ${tp.x+dx2},${tp.y+dy2} ${tp.x},${tp.y}`;
}

function cpDelta(side,cp){
  switch(side){
    case'right':return[cp,0];
    case'left':return[-cp,0];
    case'bottom':return[0,cp];
    case'top':return[0,-cp];
    default:return[cp,0];
  }
}

function resolveColor(c){
  return({'1':'#e03e3e','2':'#d9730d','3':'#dfab01','4':'#0f7b6c','5':'#0b6e99','6':'#6940a5'})[c]||c;
}

function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}

// ---- selection ----
function selectNode(id,excl){
  if(excl)sel.clear();
  sel.add(id);
  renderSelState();
}
function deselAll(){sel.clear();renderSelState();}
function renderSelState(){
  for(const el of world.querySelectorAll('.node'))
    el.classList.toggle('selected',sel.has(el.dataset.id));
}

// ---- interactions ----
function startDrag(id,e){
  const cp=scr2can(e.clientX,e.clientY);
  const n=doc.nodes.find(x=>x.id===id);
  if(!n)return;
  mode='dragging';
  dragS={id,sx:cp.x,sy:cp.y,ox:n.x,oy:n.y};
  world.querySelector('[data-id="'+id+'"]')?.classList.add('dragging');
}

function startResize(id,e){
  const n=doc.nodes.find(x=>x.id===id);
  if(!n)return;
  mode='resizing';
  resS={id,sx:e.clientX,sy:e.clientY,ow:n.width,oh:n.height};
}

function startConnect(id,side,e){
  const n=doc.nodes.find(x=>x.id===id);
  if(!n)return;
  const fp=portPos(n,side);
  mode='connecting';
  conS={id,side,x:fp.x,y:fp.y};
  prevLine.setAttribute('x1',fp.x);prevLine.setAttribute('y1',fp.y);
  prevLine.setAttribute('x2',fp.x);prevLine.setAttribute('y2',fp.y);
}

function startEdit(id){
  editId=id;
  const el=world.querySelector('[data-id="'+id+'"]');
  const body=el?.querySelector('.node-body');
  if(!body)return;
  const n=doc.nodes.find(x=>x.id===id);
  // For file nodes, swap rendered HTML back to raw markdown for editing
  if(n&&n.type==='file'&&fileContents[n.file]!=null){
    const savedScroll=body.scrollTop;
    body.textContent=fileContents[n.file];
    requestAnimationFrame(()=>{body.scrollTop=savedScroll;});
  }
  body.contentEditable='true';
  body.focus();
  const r=document.createRange();r.selectNodeContents(body);r.collapse(false);
  const s=window.getSelection();s.removeAllRanges();s.addRange(r);
  const editBtnEl=el.querySelector('.node-edit');
  if(editBtnEl&&editBtnEl.style.display!=='none'){
    editBtnEl.innerHTML='&#128190;';
    editBtnEl.title='Save';
  }
}

function stopEdit(id){
  if(editId!==id)return;
  const el=world.querySelector('[data-id="'+id+'"]');
  const body=el?.querySelector('.node-body');
  if(!body)return;
  const txt=body.innerText||'';
  const n=doc.nodes.find(x=>x.id===id);
  if(n&&n.type==='text'&&n.text!==txt){n.text=txt;emit();}
  if(n&&n.type==='file'&&fileContents[n.file]!==txt){
    fileContents[n.file]=txt;
    vsc.postMessage({type:'updateFileContent',file:n.file,content:txt});
  }
  body.contentEditable='false';
  editId=null;
  const editBtnEl=el.querySelector('.node-edit');
  if(editBtnEl&&editBtnEl.style.display!=='none'){
    editBtnEl.innerHTML='&#9998;';
    editBtnEl.title='Edit';
  }
  const savedScroll=body.scrollTop;
  render();
  requestAnimationFrame(()=>{body.scrollTop=savedScroll;});
}

// ---- CRUD ----
function addText(x,y){
  const n={id:uid(),type:'text',x:Math.round(x-150),y:Math.round(y-60),width:300,height:120,text:''};
  doc.nodes.push(n);render();emit();
  setTimeout(()=>startEdit(n.id),30);
  selectNode(n.id,true);
}

function addNoteNode(x,y,file){
  const n={id:uid(),type:'file',x:Math.round(x-150),y:Math.round(y-60),width:300,height:100,file};
  doc.nodes.push(n);render();emit();
  selectNode(n.id,true);
}

function deleteNode(id){
  doc.nodes=doc.nodes.filter(n=>n.id!==id);
  doc.edges=(doc.edges||[]).filter(e=>e.fromNode!==id&&e.toNode!==id);
  sel.delete(id);render();emit();
}

function deleteEdge(id){
  doc.edges=(doc.edges||[]).filter(e=>e.id!==id);
  render();emit();
}

function delSelected(){for(const id of sel)deleteNode(id);}

function addEdge(fromNode,fromSide,toNode,toSide){
  doc.edges=doc.edges||[];
  const id='e'+Date.now().toString(36);
  doc.edges.push({id,fromNode,fromSide,toNode,toSide});
  render();emit();
}

// ---- events ----
container.addEventListener('mousedown',e=>{
  if(e.target===container||e.target===world||e.target.id==='edges-svg'){
    deselAll();
    mode='panning';
    panS={sx:e.clientX,sy:e.clientY,tx:T.x,ty:T.y};
  }
});

document.addEventListener('mousemove',e=>{
  if(mode==='panning'&&panS){
    T.x=panS.tx+(e.clientX-panS.sx);
    T.y=panS.ty+(e.clientY-panS.sy);
    applyT();
  }else if(mode==='dragging'&&dragS){
    const cp=scr2can(e.clientX,e.clientY);
    const n=doc.nodes.find(x=>x.id===dragS.id);
    if(n){
      n.x=Math.round(dragS.ox+(cp.x-dragS.sx));
      n.y=Math.round(dragS.oy+(cp.y-dragS.sy));
      const el=world.querySelector('[data-id="'+dragS.id+'"]');
      if(el){el.style.left=n.x+'px';el.style.top=n.y+'px';}
      renderEdges();
    }
  }else if(mode==='resizing'&&resS){
    const dx=(e.clientX-resS.sx)/T.s,dy=(e.clientY-resS.sy)/T.s;
    const n=doc.nodes.find(x=>x.id===resS.id);
    if(n){
      n.width=Math.max(100,Math.round(resS.ow+dx));
      n.height=Math.max(60,Math.round(resS.oh+dy));
      const el=world.querySelector('[data-id="'+resS.id+'"]');
      if(el){el.style.width=n.width+'px';el.style.height=n.height+'px';}
      renderEdges();
    }
  }else if(mode==='connecting'&&conS){
    const cp=scr2can(e.clientX,e.clientY);
    prevLine.setAttribute('x2',cp.x);prevLine.setAttribute('y2',cp.y);
  }
});

document.addEventListener('mouseup',e=>{
  if(mode==='dragging'){
    world.querySelector('[data-id="'+dragS?.id+'"]')?.classList.remove('dragging');
    emit();
  }else if(mode==='resizing'){
    emit();
  }else if(mode==='connecting'&&conS){
    const tgt=document.elementFromPoint(e.clientX,e.clientY);
    const port=tgt?.closest?.('.port');
    if(port&&port.dataset.nid!==conS.id){
      addEdge(conS.id,conS.side,port.dataset.nid,port.dataset.side);
    }
    prevLine.setAttribute('x1',0);prevLine.setAttribute('y1',0);
    prevLine.setAttribute('x2',0);prevLine.setAttribute('y2',0);
  }
  mode='idle';panS=dragS=resS=conS=null;
});

container.addEventListener('wheel',e=>{
  const bodyEl=e.target.closest?.('.node-body');
  if(bodyEl&&(bodyEl.scrollHeight>bodyEl.clientHeight||bodyEl.scrollWidth>bodyEl.clientWidth))return;
  e.preventDefault();
  const r=container.getBoundingClientRect();
  const mx=e.clientX-r.left,my=e.clientY-r.top;
  const factor=e.deltaY<0?1.1:1/1.1;
  const ns=clamp(T.s*factor,0.08,5);
  T.x=mx-(mx-T.x)*(ns/T.s);
  T.y=my-(my-T.y)*(ns/T.s);
  T.s=ns;
  applyT();
},{passive:false});

container.addEventListener('dblclick',e=>{
  if(e.target===container||e.target===world||(e.target.id&&['container','world','edges-svg'].includes(e.target.id))){
    const cp=scr2can(e.clientX,e.clientY);
    addText(cp.x+150,cp.y+60);
  }
});

document.addEventListener('keydown',e=>{
  if(editId)return;
  if((e.key==='Delete'||e.key==='Backspace')&&sel.size>0){delSelected();}
  if(e.key==='Escape')deselAll();
});

container.addEventListener('contextmenu',e=>{
  e.preventDefault();
  const nodeEl=e.target.closest?.('.node');
  if(nodeEl) showNodeMenu(e.clientX,e.clientY,nodeEl.dataset.id);
  else showBgMenu(e.clientX,e.clientY,e.clientX,e.clientY);
});

// ---- toolbar ----
document.getElementById('btn-text').addEventListener('click',()=>{
  const r=container.getBoundingClientRect();
  const cp=scr2can(r.left+r.width/2,r.top+r.height/2);
  addText(cp.x+150,cp.y+60);
});
document.getElementById('btn-note').addEventListener('click',()=>{
  const r=container.getBoundingClientRect();
  const cp=scr2can(r.left+r.width/2,r.top+r.height/2);
  vsc.postMessage({type:'pickNote',x:cp.x+150,y:cp.y+60});
});
document.getElementById('btn-reset').addEventListener('click',()=>{
  T={x:0,y:0,s:1};applyT();
});

// ---- context menu ----
function showNodeMenu(sx,sy,id){
  closeMenu();
  const m=mkMenu(sx,sy);
  const n=doc.nodes.find(x=>x.id===id);
  if(n?.type==='text') addMI(m,'Edit Text',()=>startEdit(id));
  addMI(m,'Set Color\u2026',()=>showColorMenu(sx,sy,id));
  addSep(m);
  addMI(m,'Delete',()=>deleteNode(id));
  document.body.appendChild(m);
  document.addEventListener('mousedown',closeMenu,{once:true});
}

function showBgMenu(sx,sy,ex,ey){
  closeMenu();
  const cp=scr2can(ex,ey);
  const m=mkMenu(sx,sy);
  addMI(m,'Add Text Card',()=>addText(cp.x+150,cp.y+60));
  addMI(m,'Add Note Link\u2026',()=>vsc.postMessage({type:'pickNote',x:cp.x+150,y:cp.y+60}));
  document.body.appendChild(m);
  document.addEventListener('mousedown',closeMenu,{once:true});
}

function showColorMenu(sx,sy,id){
  closeMenu();
  const m=mkMenu(sx,sy);
  const cols=[['Default',null],['Red','1'],['Orange','2'],['Yellow','3'],['Green','4'],['Cyan','5'],['Purple','6']];
  for(const[label,val]of cols){
    addMI(m,label,()=>{
      const n=doc.nodes.find(x=>x.id===id);
      if(!n)return;
      if(val)n.color=val;else delete n.color;
      render();emit();
    });
  }
  document.body.appendChild(m);
  document.addEventListener('mousedown',closeMenu,{once:true});
}

function mkMenu(sx,sy){
  const m=document.createElement('div');m.className='menu';
  m.style.left=sx+'px';m.style.top=sy+'px';
  return m;
}
function addMI(m,label,fn){
  const i=document.createElement('div');i.className='menu-item';i.textContent=label;
  i.addEventListener('click',()=>{closeMenu();fn();});
  m.appendChild(i);
}
function addSep(m){const s=document.createElement('div');s.className='menu-sep';m.appendChild(s);}
function closeMenu(){document.querySelector('.menu')?.remove();}

// ---- messages from extension ----
window.addEventListener('message',ev=>{
  const msg=ev.data;
  if(msg.type==='init'){
    try{doc=JSON.parse(msg.content)||{nodes:[],edges:[]};}catch{doc={nodes:[],edges:[]};}
    if(!doc.nodes)doc.nodes=[];
    if(!doc.edges)doc.edges=[];
    fileContents=msg.fileContents||{};
    renderedContents=msg.renderedContents||{};
    render();applyT();
  }else if(msg.type==='fileContentRendered'){
    renderedContents[msg.file]=msg.rendered;
    render();
  }else if(msg.type==='noteSelected'){
    addNoteNode(msg.x||0,msg.y||0,msg.file);
  }
});

// ---- emit ----
let emitT=null;
function emit(){
  clearTimeout(emitT);
  emitT=setTimeout(()=>{
    vsc.postMessage({type:'update',content:JSON.stringify(doc,null,2)});
  },150);
}

// ---- ready ----
applyT();
vsc.postMessage({type:'ready'});
})();
