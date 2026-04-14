import { NoteURI } from './uri';
import { Resource } from './resource';

export interface Connection {
  source: NoteURI;
  target: NoteURI;
}

type WorkspaceListener = () => void;

export class Workspace {
  private resources: Map<string, Resource> = new Map();
  private listeners: Set<WorkspaceListener> = new Set();

  set(resource: Resource, emitChange = true): void {
    this.resources.set(resource.uri.path, resource);
    if (emitChange) {
      this.notifyListeners();
    }
  }

  get(uri: NoteURI): Resource | undefined {
    return this.resources.get(uri.path);
  }

  delete(uri: NoteURI, emitChange = true): boolean {
    const deleted = this.resources.delete(uri.path);
    if (deleted && emitChange) {
      this.notifyListeners();
    }
    return deleted;
  }

  clear(emitChange = true): void {
    this.resources.clear();
    if (emitChange) {
      this.notifyListeners();
    }
  }

  refresh(): void {
    this.notifyListeners();
  }

  subscribe(listener: WorkspaceListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  find(target: string): Resource | undefined {
    // Exact path match
    const exact = this.resources.get(target);
    if (exact) return exact;

    // Search by title
    for (const resource of this.resources.values()) {
      if (resource.title === target) return resource;
    }

    // Search by basename (without extension)
    for (const resource of this.resources.values()) {
      const base = resource.uri.getBasename().replace(/\.[^.]+$/, '');
      if (base === target) return resource;
    }

    return undefined;
  }

  list(): Resource[] {
    return Array.from(this.resources.values());
  }

  getConnections(uri: NoteURI): Connection[] {
    return [...this.getLinks(uri), ...this.getBacklinks(uri)];
  }

  getLinks(uri: NoteURI): Connection[] {
    const resource = this.get(uri);
    if (!resource) return [];

    return resource.links
      .map(link => {
        const target = this.find(link.target);
        if (!target) return null;
        return { source: uri, target: target.uri };
      })
      .filter((c): c is Connection => c !== null);
  }

  getBacklinks(uri: NoteURI): Connection[] {
    const backlinks: Connection[] = [];
    for (const resource of this.resources.values()) {
      for (const link of resource.links) {
        const target = this.find(link.target);
        if (target && target.uri.equals(uri)) {
          backlinks.push({ source: resource.uri, target: uri });
        }
      }
    }
    return backlinks;
  }

  getOrphans(): Resource[] {
    return this.list().filter(resource => this.getBacklinks(resource.uri).length === 0);
  }

  getPlaceholders(): string[] {
    const seen = new Set<string>();
    const placeholders: string[] = [];
    for (const resource of this.resources.values()) {
      for (const link of resource.links) {
        if (link.type !== 'wikilink') continue;
        if (seen.has(link.target)) continue;
        seen.add(link.target);
        if (!this.find(link.target)) {
          placeholders.push(link.target);
        }
      }
    }
    return placeholders;
  }

  private notifyListeners(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}
