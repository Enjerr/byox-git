import { createHash } from 'node:crypto';
import { deflateSync, inflateSync } from 'node:zlib';

export type GitObjectType = 'blob' | 'tree' | 'commit';

export interface TreeEntry {
  path: string;
  hash: string;
}

export interface CommitRecord {
  treeHash: string;
  parentHash: string | null;
  author: string;
  message: string;
  timestamp: string;
}

export function serializeGitObject(type: GitObjectType, payload: string): Buffer {
  const body = Buffer.from(payload, 'utf8');
  const header = Buffer.from(`${type} ${body.length}\0`, 'utf8');
  return Buffer.concat([header, body]);
}

export function hashGitObject(type: GitObjectType, payload: string): string {
  const raw = serializeGitObject(type, payload);
  return createHash('sha256').update(raw).digest('hex');
}

export function compressGitObject(type: GitObjectType, payload: string): Buffer {
  return deflateSync(serializeGitObject(type, payload));
}

export function decompressGitObject(compressed: Buffer): { type: GitObjectType; payload: string } {
  const raw = inflateSync(compressed);
  const nullIdx = raw.indexOf(0);
  if (nullIdx === -1) {
    throw new Error('Corrupt git object: missing null header delimiter.');
  }
  const header = raw.subarray(0, nullIdx).toString('utf8');
  const spaceIdx = header.indexOf(' ');
  const type = header.slice(0, spaceIdx) as GitObjectType;
  const payload = raw.subarray(nullIdx + 1).toString('utf8');
  return { type, payload };
}

export function serializeTree(entries: TreeEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.path.localeCompare(b.path));
  return JSON.stringify(sorted);
}

export function parseTree(payload: string): TreeEntry[] {
  return JSON.parse(payload) as TreeEntry[];
}

export function serializeCommit(record: CommitRecord): string {
  return JSON.stringify(record);
}

export function parseCommit(payload: string): CommitRecord {
  return JSON.parse(payload) as CommitRecord;
}
