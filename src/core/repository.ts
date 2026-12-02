import { computeLineDiff, formatUnifiedDiff } from './diff.ts';
import {
  compressGitObject,
  decompressGitObject,
  hashGitObject,
  parseCommit,
  parseTree,
  serializeCommit,
  serializeTree,
  type CommitRecord,
  type GitObjectType,
  type TreeEntry
} from './objects.ts';

export interface ObjectStorage {
  init(): void;
  writeObject(hash: string, compressed: Buffer): void;
  readObject(hash: string): Buffer | null;
  readHead(): string;
  writeHead(ref: string): void;
  readRef(ref: string): string | null;
  writeRef(ref: string, commitHash: string): void;
  listRefs(): Record<string, string>;
  readIndex(): Record<string, string>;
  writeIndex(index: Record<string, string>): void;
  readWorkingFile(path: string): string | null;
  writeWorkingFile(path: string, content: string): void;
  listWorkingFiles(): string[];
}

export interface RepoStatus {
  branch: string;
  headCommit: string | null;
  staged: string[];
  modified: string[];
  untracked: string[];
}

export interface LogEntry {
  hash: string;
  commit: CommitRecord;
}

export class VcsEngine {
  private readonly storage: ObjectStorage;

  constructor(storage: ObjectStorage) {
    this.storage = storage;
  }

  init(): void {
    this.storage.init();
    this.storage.writeHead('refs/heads/main');
    this.storage.writeIndex({});
  }

  hashObject(type: GitObjectType, payload: string, persist = true): string {
    const hash = hashGitObject(type, payload);
    if (persist) {
      this.storage.writeObject(hash, compressGitObject(type, payload));
    }
    return hash;
  }

  add(filePath: string): string {
    const content = this.storage.readWorkingFile(filePath);
    if (content === null) {
      throw new Error(`Working file does not exist: ${filePath}`);
    }
    const blobHash = this.hashObject('blob', content, true);
    const index = this.storage.readIndex();
    index[filePath] = blobHash;
    this.storage.writeIndex(index);
    return blobHash;
  }

  private resolveHeadCommit(): { branch: string; commitHash: string | null } {
    const head = this.storage.readHead();
    if (head.startsWith('refs/heads/')) {
      return {
        branch: head.slice('refs/heads/'.length),
        commitHash: this.storage.readRef(head)
      };
    }
    return { branch: 'detached', commitHash: head || null };
  }

  private readCommitTreeMap(commitHash: string | null): Record<string, string> {
    if (!commitHash) {
      return {};
    }
    const commitRaw = this.storage.readObject(commitHash);
    if (!commitRaw) {
      return {};
    }
    const commitObj = parseCommit(decompressGitObject(commitRaw).payload);
    const treeRaw = this.storage.readObject(commitObj.treeHash);
    if (!treeRaw) {
      return {};
    }
    const entries = parseTree(decompressGitObject(treeRaw).payload);
    const map: Record<string, string> = {};
    for (const entry of entries) {
      map[entry.path] = entry.hash;
    }
    return map;
  }

  status(): RepoStatus {
    const { branch, commitHash } = this.resolveHeadCommit();
    const headTree = this.readCommitTreeMap(commitHash);
    const index = this.storage.readIndex();
    const workingFiles = this.storage.listWorkingFiles();

    const staged: string[] = [];
    for (const [path, hash] of Object.entries(index)) {
      if (headTree[path] !== hash) {
        staged.push(path);
      }
    }

    const modified: string[] = [];
    const untracked: string[] = [];
    for (const path of workingFiles) {
      const content = this.storage.readWorkingFile(path) ?? '';
      const workingHash = hashGitObject('blob', content);
      if (!(path in index)) {
        untracked.push(path);
      } else if (index[path] !== workingHash) {
        modified.push(path);
      }
    }

    return {
      branch,
      headCommit: commitHash,
      staged: staged.sort(),
      modified: modified.sort(),
      untracked: untracked.sort()
    };
  }

  commit(message: string, author = 'BYOX Developer'): string {
    const index = this.storage.readIndex();
    const entries: TreeEntry[] = Object.entries(index).map(([path, hash]) => ({ path, hash }));
    const treeHash = this.hashObject('tree', serializeTree(entries), true);
    const { commitHash: parentHash } = this.resolveHeadCommit();
    const record: CommitRecord = {
      treeHash,
      parentHash,
      author,
      message,
      timestamp: new Date().toISOString()
    };
    const commitHash = this.hashObject('commit', serializeCommit(record), true);
    const head = this.storage.readHead();
    if (head.startsWith('refs/heads/')) {
      this.storage.writeRef(head, commitHash);
    } else {
      this.storage.writeHead(commitHash);
    }
    return commitHash;
  }

  log(): LogEntry[] {
    const entries: LogEntry[] = [];
    let current = this.resolveHeadCommit().commitHash;
    while (current) {
      const raw = this.storage.readObject(current);
      if (!raw) {
        break;
      }
      const commit = parseCommit(decompressGitObject(raw).payload);
      entries.push({ hash: current, commit });
      current = commit.parentHash;
    }
    return entries;
  }

  createBranch(name: string): string {
    const { commitHash } = this.resolveHeadCommit();
    if (!commitHash) {
      throw new Error('Cannot create branch without an initial commit.');
    }
    this.storage.writeRef(`refs/heads/${name}`, commitHash);
    return commitHash;
  }

  checkout(branchName: string): void {
    const ref = `refs/heads/${branchName}`;
    const targetCommit = this.storage.readRef(ref);
    if (!targetCommit) {
      throw new Error(`Branch not found: ${branchName}`);
    }
    const treeMap = this.readCommitTreeMap(targetCommit);
    for (const [path, blobHash] of Object.entries(treeMap)) {
      const rawBlob = this.storage.readObject(blobHash);
      if (rawBlob) {
        this.storage.writeWorkingFile(path, decompressGitObject(rawBlob).payload);
      }
    }
    this.storage.writeIndex(treeMap);
    this.storage.writeHead(ref);
  }

  diffWorking(filePath: string): string {
    const index = this.storage.readIndex();
    const indexedHash = index[filePath];
    let baseContent = '';
    if (indexedHash) {
      const raw = this.storage.readObject(indexedHash);
      if (raw) {
        baseContent = decompressGitObject(raw).payload;
      }
    }
    const workingContent = this.storage.readWorkingFile(filePath) ?? '';
    return formatUnifiedDiff(filePath, computeLineDiff(baseContent, workingContent));
  }
}
