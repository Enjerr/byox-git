import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FsObjectStorage } from '../adapters/fs-store.ts';
import { VcsEngine } from '../core/repository.ts';

export function runGitCli(args: string[], workdir: string): number {
  const storage = new FsObjectStorage(workdir);
  const vcs = new VcsEngine(storage);
  const cmd = args[0] ?? 'status';

  if (cmd === 'init') {
    vcs.init();
    process.stdout.write('Initialized empty .byoxgit repository.\n');
    return 0;
  }
  if (cmd === 'add' && args[1]) {
    const hash = vcs.add(args[1]);
    process.stdout.write(`Staged ${args[1]} (${hash.slice(0, 12)})\n`);
    return 0;
  }
  if (cmd === 'commit') {
    const msg = args.slice(1).join(' ') || 'chore: commit';
    const hash = vcs.commit(msg);
    process.stdout.write(`Committed ${hash.slice(0, 12)} ${msg}\n`);
    return 0;
  }
  if (cmd === 'status') {
    process.stdout.write(JSON.stringify(vcs.status(), null, 2) + '\n');
    return 0;
  }
  if (cmd === 'log') {
    process.stdout.write(JSON.stringify(vcs.log(), null, 2) + '\n');
    return 0;
  }
  if (cmd === 'branch' && args[1]) {
    const hash = vcs.createBranch(args[1]);
    process.stdout.write(`Created branch ${args[1]} at ${hash.slice(0, 12)}\n`);
    return 0;
  }
  if (cmd === 'checkout' && args[1]) {
    vcs.checkout(args[1]);
    process.stdout.write(`Switched to branch ${args[1]}\n`);
    return 0;
  }
  if (cmd === 'diff' && args[1]) {
    process.stdout.write(vcs.diffWorking(args[1]) + '\n');
    return 0;
  }
  process.stderr.write('Usage: byox-git <init|add|commit|status|log|branch|checkout|diff>\n');
  return 1;
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && resolve(process.argv[1]) === resolve(currentFile)) {
  process.exitCode = runGitCli(process.argv.slice(2), process.cwd());
}
