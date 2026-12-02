import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import type { ObjectStorage } from '../core/repository.ts';

export class FsObjectStorage implements ObjectStorage {
  private readonly workdir: string;
  private readonly gitDir: string;

  constructor(workdir: string) {
    this.workdir = workdir;
    this.gitDir = join(workdir, '.byoxgit');
  }

  init(): void {
    mkdirSync(join(this.gitDir, 'objects'), { recursive: true });
    mkdirSync(join(this.gitDir, 'refs', 'heads'), { recursive: true });
    if (!existsSync(join(this.gitDir, 'HEAD'))) {
      writeFileSync(join(this.gitDir, 'HEAD'), 'refs/heads/main\n', 'utf8');
    }
    if (!existsSync(join(this.gitDir, 'index.json'))) {
      writeFileSync(join(this.gitDir, 'index.json'), '{}\n', 'utf8');
    }
  }

  writeObject(hash: string, compressed: Buffer): void {
    const dir = join(this.gitDir, 'objects', hash.slice(0, 2));
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, hash.slice(2)), compressed);
  }

  readObject(hash: string): Buffer | null {
    const filePath = join(this.gitDir, 'objects', hash.slice(0, 2), hash.slice(2));
    if (!existsSync(filePath)) {
      return null;
    }
    return readFileSync(filePath);
  }

  readHead(): string {
    const headPath = join(this.gitDir, 'HEAD');
    if (!existsSync(headPath)) {
      return 'refs/heads/main';
    }
    return readFileSync(headPath, 'utf8').trim();
  }

  writeHead(ref: string): void {
    writeFileSync(join(this.gitDir, 'HEAD'), ref + '\n', 'utf8');
  }

  readRef(ref: string): string | null {
    const target = join(this.gitDir, ref);
    if (!existsSync(target)) {
      return null;
    }
    return readFileSync(target, 'utf8').trim() || null;
  }

  writeRef(ref: string, commitHash: string): void {
    const target = join(this.gitDir, ref);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, commitHash + '\n', 'utf8');
  }

  listRefs(): Record<string, string> {
    const headsDir = join(this.gitDir, 'refs', 'heads');
    if (!existsSync(headsDir)) {
      return {};
    }
    const out: Record<string, string> = {};
    for (const file of readdirSync(headsDir)) {
      const val = this.readRef(`refs/heads/${file}`);
      if (val) {
        out[`refs/heads/${file}`] = val;
      }
    }
    return out;
  }

  readIndex(): Record<string, string> {
    const indexPath = join(this.gitDir, 'index.json');
    if (!existsSync(indexPath)) {
      return {};
    }
    return JSON.parse(readFileSync(indexPath, 'utf8')) as Record<string, string>;
  }

  writeIndex(index: Record<string, string>): void {
    writeFileSync(join(this.gitDir, 'index.json'), JSON.stringify(index, null, 2) + '\n', 'utf8');
  }

  readWorkingFile(path: string): string | null {
    const full = join(this.workdir, path);
    if (!existsSync(full)) {
      return null;
    }
    return readFileSync(full, 'utf8');
  }

  writeWorkingFile(path: string, content: string): void {
    const full = join(this.workdir, path);
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content, 'utf8');
  }

  listWorkingFiles(): string[] {
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir)) {
        if (entry === '.byoxgit' || entry === '.git' || entry === 'node_modules') {
          continue;
        }
        const full = join(dir, entry);
        const stat = statSync(full);
        if (stat.isDirectory()) {
          walk(full);
        } else if (stat.isFile()) {
          files.push(relative(this.workdir, full).replace(/\\/g, '/'));
        }
      }
    };
    walk(this.workdir);
    return files.sort();
  }
}
