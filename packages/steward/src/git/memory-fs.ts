type Entry =
  | { kind: "dir"; children: Set<string>; mtimeMs: number }
  | { kind: "file"; data: Uint8Array; mode: number; mtimeMs: number }
  | { kind: "link"; target: string; mtimeMs: number };

const FILE_MODE = 0o100644;

class MemoryStats {
  // isomorphic-git assigns `mode` on stats it gets back, so it must be writable.
  mode: number;
  constructor(readonly entry: Entry) {
    this.mode = entry.kind === "file" ? entry.mode : entry.kind === "link" ? 0o120000 : 0o040000;
  }
  get size() {
    return this.entry.kind === "file" ? this.entry.data.byteLength : 0;
  }
  get mtimeMs() {
    return this.entry.mtimeMs;
  }
  get ctimeMs() {
    return this.entry.mtimeMs;
  }
  isFile() {
    return this.entry.kind === "file";
  }
  isDirectory() {
    return this.entry.kind === "dir";
  }
  isSymbolicLink() {
    return this.entry.kind === "link";
  }
}

function fsError(code: string, path: string) {
  return Object.assign(new Error(`${code}: ${path}`), { code });
}

/** The file system isomorphic-git needs, held in memory for one request. */
export class MemoryFS {
  private encoder = new TextEncoder();
  private decoder = new TextDecoder();
  private entries = new Map<string, Entry>([
    ["/", { kind: "dir", children: new Set(), mtimeMs: Date.now() }],
  ]);

  promises = {
    readFile: this.readFile.bind(this),
    writeFile: this.writeFile.bind(this),
    unlink: this.unlink.bind(this),
    readdir: this.readdir.bind(this),
    mkdir: this.mkdir.bind(this),
    rmdir: this.rmdir.bind(this),
    stat: this.stat.bind(this),
    lstat: this.stat.bind(this),
    readlink: this.readlink.bind(this),
    symlink: this.symlink.bind(this),
  };

  private normalize(input: string) {
    const segments: string[] = [];
    for (const part of input.split("/")) {
      if (!part || part === ".") continue;
      if (part === "..") segments.pop();
      else segments.push(part);
    }
    return `/${segments.join("/")}`;
  }

  private parent(path: string) {
    const parts = this.normalize(path).split("/").filter(Boolean);
    parts.pop();
    return `/${parts.join("/")}`;
  }

  private basename(path: string) {
    return this.normalize(path).split("/").filter(Boolean).pop() ?? "";
  }

  private requireEntry(path: string) {
    const entry = this.entries.get(this.normalize(path));
    if (!entry) throw fsError("ENOENT", path);
    return entry;
  }

  private requireDir(path: string) {
    const entry = this.requireEntry(path);
    if (entry.kind !== "dir") throw fsError("ENOTDIR", path);
    return entry;
  }

  private place(path: string, entry: Entry) {
    const target = this.normalize(path);
    if (this.entries.get(target)?.kind === "dir") throw fsError("EISDIR", path);
    this.entries.set(target, entry);
    this.requireDir(this.parent(target)).children.add(this.basename(target));
  }

  async mkdir(path: string, options?: { recursive?: boolean } | number) {
    const target = this.normalize(path);
    if (target === "/" || this.entries.has(target)) {
      if (target !== "/" && typeof options !== "object") throw fsError("EEXIST", path);
      return;
    }
    const parent = this.parent(target);
    if (!this.entries.has(parent)) {
      if (!(typeof options === "object" && options?.recursive)) throw fsError("ENOENT", parent);
      await this.mkdir(parent, { recursive: true });
    }
    this.entries.set(target, { kind: "dir", children: new Set(), mtimeMs: Date.now() });
    this.requireDir(parent).children.add(this.basename(target));
  }

  async writeFile(
    path: string,
    data: string | Uint8Array | ArrayBuffer,
    options?: string | { mode?: number },
  ) {
    await this.mkdir(this.parent(path), { recursive: true });
    const bytes =
      typeof data === "string"
        ? this.encoder.encode(data)
        : data instanceof Uint8Array
          ? data
          : new Uint8Array(data);
    const existing = this.entries.get(this.normalize(path));
    const mode =
      typeof options === "object" && options.mode
        ? options.mode
        : existing?.kind === "file"
          ? existing.mode
          : FILE_MODE;
    this.place(path, { kind: "file", data: bytes, mode, mtimeMs: Date.now() });
  }

  async readFile(path: string, options?: string | { encoding?: string }) {
    const entry = this.requireEntry(path);
    if (entry.kind !== "file") throw fsError("EISDIR", path);
    const encoding = typeof options === "string" ? options : options?.encoding;
    return encoding ? this.decoder.decode(entry.data) : entry.data;
  }

  async symlink(target: string, path: string) {
    await this.mkdir(this.parent(path), { recursive: true });
    this.place(path, { kind: "link", target, mtimeMs: Date.now() });
  }

  async readlink(path: string) {
    const entry = this.requireEntry(path);
    if (entry.kind !== "link") throw fsError("EINVAL", path);
    return entry.target;
  }

  async readdir(path: string) {
    return [...this.requireDir(path).children].sort();
  }

  async unlink(path: string) {
    const target = this.normalize(path);
    if (this.requireEntry(target).kind === "dir") throw fsError("EISDIR", path);
    this.entries.delete(target);
    this.requireDir(this.parent(target)).children.delete(this.basename(target));
  }

  async rmdir(path: string, options?: { recursive?: boolean }) {
    const target = this.normalize(path);
    const entry = this.requireDir(target);
    if (entry.children.size > 0) {
      if (!options?.recursive) throw fsError("ENOTEMPTY", path);
      for (const child of [...entry.children]) {
        const childPath = `${target}/${child}`;
        if (this.entries.get(childPath)?.kind === "dir") await this.rmdir(childPath, options);
        else await this.unlink(childPath);
      }
    }
    this.entries.delete(target);
    this.requireDir(this.parent(target)).children.delete(this.basename(target));
  }

  async stat(path: string) {
    return new MemoryStats(this.requireEntry(path));
  }

  /** A deep copy, so a test remote can hand out independent clones. */
  copy() {
    const next = new MemoryFS();
    next.entries = new Map(
      [...this.entries].map(([path, entry]): [string, Entry] => [
        path,
        entry.kind === "dir"
          ? { ...entry, children: new Set(entry.children) }
          : entry.kind === "file"
            ? { ...entry, data: entry.data.slice() }
            : { ...entry },
      ]),
    );
    return next;
  }
}
