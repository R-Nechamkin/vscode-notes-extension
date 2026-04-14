import { NoteURI } from './uri';
import { Resource } from './resource';

export interface Connection {
  source: NoteURI;
  target: NoteURI;
}

export class Workspace {
  private resources: Map<string, Resource> = new Map();

  set(resource: Resource): void {
    this.resources.set(resource.uri.path, resource);
  }

  get(uri: NoteURI): Resource | undefined {
    return this.resources.get(uri.path);
  }

  delete(uri: NoteURI): boolean {
    return this.resources.delete(uri.path);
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
}
