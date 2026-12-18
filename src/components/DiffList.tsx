/* Hublot_Cheung */
import type { DiffEntry } from '../core/project';

export function formatDiffEntry(
  entry: DiffEntry,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const params = entry.params ?? {};
  if (entry.kind === 'clip' && entry.key === 'added' && params.assetId === undefined) {
    return t('diff.clip.addedMidi', params);
  }
  const key = `diff.${entry.kind}.${entry.key}`;
  const text = t(key, params);
  if (text === key) {
    return `${entry.kind}.${entry.key} ${JSON.stringify(params)}`;
  }
  return text;
}

export function DiffList({
  diff,
  t,
}: {
  diff: DiffEntry[];
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  return (
    <ul className="diff-list">
      {diff.map((entry, index) => (
        <li key={`${entry.kind}-${entry.key}-${index}`}>{formatDiffEntry(entry, t)}</li>
      ))}
    </ul>
  );
}
