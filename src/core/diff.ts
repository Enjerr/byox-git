export interface DiffLine {
  kind: 'context' | 'add' | 'remove';
  text: string;
}

export function computeLineDiff(beforeText: string, afterText: string): DiffLine[] {
  const a = beforeText === '' ? [] : beforeText.split(/\r?\n/);
  const b = afterText === '' ? [] : afterText.split(/\r?\n/);
  const m = a.length;
  const n = b.length;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i -= 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      if (a[i] === b[j]) {
        dp[i][j] = 1 + dp[i + 1][j + 1];
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const diff: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (a[i] === b[j]) {
      diff.push({ kind: 'context', text: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ kind: 'remove', text: a[i] });
      i += 1;
    } else {
      diff.push({ kind: 'add', text: b[j] });
      j += 1;
    }
  }
  while (i < m) {
    diff.push({ kind: 'remove', text: a[i] });
    i += 1;
  }
  while (j < n) {
    diff.push({ kind: 'add', text: b[j] });
    j += 1;
  }
  return diff;
}

export function formatUnifiedDiff(path: string, lines: DiffLine[]): string {
  const header = [`--- a/${path}`, `+++ b/${path}`];
  const body = lines.map((l) => {
    if (l.kind === 'add') {
      return `+${l.text}`;
    }
    if (l.kind === 'remove') {
      return `-${l.text}`;
    }
    return ` ${l.text}`;
  });
  return [...header, ...body].join('\n');
}
