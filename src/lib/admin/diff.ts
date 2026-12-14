export type DiffLineType = 'add' | 'remove' | 'context';

export interface DiffLine {
  type: DiffLineType;
  content: string;
  oldLineNumber?: number;
  newLineNumber?: number;
}

export interface LineDiffResult {
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
  hasChanges: boolean;
  lines: DiffLine[];
  collapsedLines: Array<
    | DiffLine
    | { type: 'hunk_gap'; hiddenCount: number }
  >;
}

/**
 * Computes a deterministic line-by-line diff between two strings using LCS.
 * Collapses long runs of unchanged context lines so confirmation modals stay scannable.
 */
export function computeLineDiff(
  beforeText: string,
  afterText: string,
  contextRadius = 2
): LineDiffResult {
  const normBefore = beforeText.replace(/\r\n/g, '\n');
  const normAfter = afterText.replace(/\r\n/g, '\n');

  const oldLines = normBefore === '' ? [] : normBefore.split('\n');
  const newLines = normAfter === '' ? [] : normAfter.split('\n');

  const m = oldLines.length;
  const n = newLines.length;

  // Build DP table for LCS
  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const lines: DiffLine[] = [];
  let i = 0;
  let j = 0;
  let oldLn = 1;
  let newLn = 1;
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      lines.push({
        type: 'context',
        content: oldLines[i],
        oldLineNumber: oldLn++,
        newLineNumber: newLn++,
      });
      unchangedCount++;
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      lines.push({
        type: 'remove',
        content: oldLines[i],
        oldLineNumber: oldLn++,
      });
      removedCount++;
      i++;
    } else {
      lines.push({
        type: 'add',
        content: newLines[j],
        newLineNumber: newLn++,
      });
      addedCount++;
      j++;
    }
  }

  while (i < m) {
    lines.push({
      type: 'remove',
      content: oldLines[i],
      oldLineNumber: oldLn++,
    });
    removedCount++;
    i++;
  }

  while (j < n) {
    lines.push({
      type: 'add',
      content: newLines[j],
      newLineNumber: newLn++,
    });
    addedCount++;
    j++;
  }

  const hasChanges = addedCount > 0 || removedCount > 0;

  // Collapse unchanged context runs outside `contextRadius` of any change
  const keepIndices = new Set<number>();
  lines.forEach((line, idx) => {
    if (line.type !== 'context') {
      for (
        let k = Math.max(0, idx - contextRadius);
        k <= Math.min(lines.length - 1, idx + contextRadius);
        k++
      ) {
        keepIndices.add(k);
      }
    }
  });

  const collapsedLines: LineDiffResult['collapsedLines'] = [];
  if (!hasChanges) {
    return {
      addedCount,
      removedCount,
      unchangedCount,
      hasChanges,
      lines,
      collapsedLines,
    };
  }

  let hiddenStreak = 0;
  for (let idx = 0; idx < lines.length; idx++) {
    if (keepIndices.has(idx)) {
      if (hiddenStreak > 0) {
        collapsedLines.push({ type: 'hunk_gap', hiddenCount: hiddenStreak });
        hiddenStreak = 0;
      }
      collapsedLines.push(lines[idx]);
    } else {
      hiddenStreak++;
    }
  }
  if (hiddenStreak > 0) {
    collapsedLines.push({ type: 'hunk_gap', hiddenCount: hiddenStreak });
  }

  return {
    addedCount,
    removedCount,
    unchangedCount,
    hasChanges,
    lines,
    collapsedLines,
  };
}

/**
 * Summarizes which top-level frontmatter fields changed between two snapshots.
 */
export function summarizeFrontmatterChanges(
  beforeFm: Record<string, unknown>,
  afterFm: Record<string, unknown>,
  ignoreKeys: string[] = ['updatedAt']
): string[] {
  const ignore = new Set(ignoreKeys);
  const allKeys = Array.from(
    new Set([...Object.keys(beforeFm), ...Object.keys(afterFm)])
  ).filter((k) => !ignore.has(k));

  const changed: string[] = [];
  for (const key of allKeys) {
    const a = JSON.stringify(beforeFm[key] ?? null);
    const b = JSON.stringify(afterFm[key] ?? null);
    if (a !== b) {
      changed.push(key);
    }
  }
  return changed;
}
