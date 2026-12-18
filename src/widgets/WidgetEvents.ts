type Registration<Event> = {
  listener: unknown;
  call: (event: Event) => void;
};

export class WidgetEvents<Events> {
  private readonly listeners = new Map<keyof Events, Set<Registration<Events[keyof Events]>>>();
  private closed = false;

  constructor(private readonly reportError: (error: unknown, name: string) => void) {}

  on<K extends keyof Events>(name: K, listener: (event: Events[K]) => void): () => void {
    if (this.closed) return () => {};
    const entries = this.listeners.get(name) ?? new Set<Registration<Events[keyof Events]>>();
    const entry = {listener, call: (event: Events[keyof Events]) => listener(event as Events[K])};
    this.listeners.set(name, entries);
    entries.add(entry);
    return () => {entries.delete(entry);};
  }

  off<K extends keyof Events>(name: K, listener: (event: Events[K]) => void): void {
    const entries = this.listeners.get(name);
    for (const entry of entries ?? []) {
      if (entry.listener === listener) entries?.delete(entry);
    }
  }

  emit<K extends keyof Events>(name: K, event: Events[K]): void {
    const entries = this.listeners.get(name);
    if (this.closed || !entries?.size) return;
    Object.freeze(event);
    for (const entry of [...entries]) {
      if (this.closed) break;
      try {entry.call(event);}
      catch (error) {this.reportError(error, String(name));}
    }
  }

  close(): void {
    this.closed = true;
    for (const entries of this.listeners.values()) entries.clear();
    this.listeners.clear();
  }
}
