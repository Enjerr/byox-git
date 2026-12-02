import type { ObjectStorage } from '../core/repository.ts';

export class MemoryObjectStorage implements ObjectStorage {
  private readonly objects = new Map<string, Buffer>();
  private readonly refs = new Map<string, string>();
  private readonly files = new Map<string, string>();
  private head = 'refs/heads/main';
  private index: Record<string, string> = {};

  init(): void {
    this.objects.clear();
    this.refs.clear();
    this.head = 'refs/heads/main';
    this.index = {};
  }

  writeObject(hash: string, compressed: Buffer): void {
    this.objects.set(hash, compressed);
  }

  readObject(hash: string): Buffer | null {
    return this.objects.get(hash) ?? null;
  }

  readHead(): string {
    return this.head;
  }

  writeHead(ref: string): void {
    this.head = ref;
  }

  readRef(ref: string): string | null {
    return this.refs.get(ref) ?? null;
  }

  writeRef(ref: string, commitHash: string): void {
    this.refs.set(ref, commitHash);
  }

  listRefs(): Record<string, string> {
    return Object.fromEntries(this.refs.entries());
  }

  readIndex(): Record<string, string> {
    return { ...this.index };
  }

  writeIndex(index: Record<string, string>): void {
    this.index = { ...index };
  }

  readWorkingFile(path: string): string | null {
    return this.files.get(path) ?? null;
  }

  writeWorkingFile(path: string, content: string): void {
    this.files.set(path, content);
  }

  listWorkingFiles(): string[] {
    return Array.from(this.files.keys()).sort();
  }
}
