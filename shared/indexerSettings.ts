export interface IndexerSettings {
  enabled: boolean;
  maxDepth: number;
  paths: string[];
  includeHiddenFolders: boolean;
  indexHiddenContent: boolean;
  _migrateDotfolders2026?: boolean;
}

export function createDefaultIndexerSettings(paths: string[]): IndexerSettings {
  return { enabled: true, maxDepth: 2, paths: [...paths], includeHiddenFolders: true, indexHiddenContent: false };
}

export type DriveIndexCoverage = 'none' | 'partial' | 'full';
const normalize = (value: string) => value.replaceAll('/', '\\').replace(/\\+$/, '').toLowerCase();

/** A drive containing configured folders is covered without indexing its whole root. */
export function driveIndexCoverage(drive: string, paths: string[]): DriveIndexCoverage {
  const root = normalize(drive);
  const selected = paths.filter(path => typeof path === 'string').map(normalize);
  if (selected.includes(root)) return 'full';
  return selected.some(path => path.startsWith(`${root}\\`)) ? 'partial' : 'none';
}

/** Whole-drive toggles preserve all separately selected folders and other drives. */
export function toggleIndexedDrive(drive: string, paths: string[]): string[] {
  const root = normalize(drive);
  return driveIndexCoverage(drive, paths) === 'full'
    ? paths.filter(path => normalize(path) !== root) : [...paths, drive];
}
