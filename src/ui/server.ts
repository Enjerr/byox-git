import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { MemoryObjectStorage } from '../adapters/memory-store.ts';
import { VcsEngine } from '../core/repository.ts';

export interface VcsHttpResponse {
  status: number;
  contentType: string;
  body: string;
}

export function createVcsDispatcher(engine?: VcsEngine): (method: string, rawUrl: string, bodyText?: string) => Promise<VcsHttpResponse> {
  const store = new MemoryObjectStorage();
  const vcs = engine ?? new VcsEngine(store);
  if (!engine) {
    vcs.init();
    store.writeWorkingFile('README.md', '# BYOX Git Demo\nLine 1\n');
    vcs.add('README.md');
    vcs.commit('chore: initial commit');
  }

  return async (method: string, rawUrl: string, bodyText = ''): Promise<VcsHttpResponse> => {
    const url = rawUrl.split('?')[0];
    if (method === 'GET' && url === '/') {
      const status = vcs.status();
      const log = vcs.log();
      const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>BYOX Git Explorer</title></head><body><h1>BYOX Git Explorer</h1><div id="vcs-status">Branch: ${status.branch}</div><ul id="commit-log">${log.map((l) => `<li>${l.hash.slice(0, 8)} ${l.commit.message}</li>`).join('')}</ul><button id="commit-btn" type="button">Commit</button></body></html>`;
      return { status: 200, contentType: 'text/html; charset=utf-8', body: html };
    }
    if (method === 'GET' && url === '/api/status') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(vcs.status()) };
    }
    if (method === 'GET' && url === '/api/log') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify(vcs.log()) };
    }
    if (method === 'POST' && url === '/api/commit') {
      const payload = bodyText ? (JSON.parse(bodyText) as { file?: string; content?: string; message?: string }) : {};
      const file = payload.file ?? 'notes.txt';
      const content = payload.content ?? 'Updated snapshot\n';
      const message = payload.message ?? 'feat: snapshot update';
      store.writeWorkingFile(file, content);
      vcs.add(file);
      const hash = vcs.commit(message);
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ hash, message }) };
    }
    if (method === 'GET' && url === '/api/diff') {
      return { status: 200, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ diff: vcs.diffWorking('README.md') }) };
    }
    return { status: 404, contentType: 'application/json; charset=utf-8', body: JSON.stringify({ error: 'Not Found' }) };
  };
}

export function createVcsServer(engine?: VcsEngine): Server {
  const dispatch = createVcsDispatcher(engine);
  return createServer((req: IncomingMessage, res: ServerResponse) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => {
      const body = Buffer.concat(chunks).toString('utf8');
      void dispatch(req.method ?? 'GET', req.url ?? '/', body).then((result) => {
        res.writeHead(result.status, { 'content-type': result.contentType });
        res.end(result.body);
      });
    });
  });
}
