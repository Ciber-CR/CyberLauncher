/** Resolution result returned by the main process for a dropped item. */
export type DroppedTarget = {
  name: string;
  path: string;
  ext: string;
  exists: boolean;
  iconPath: string;
  isDirectory?: boolean;
  debug?: unknown;
} | null;

/**
 * Name for the shortcut created by a desktop drop.
 *
 * A file loses its extension (`report.pdf` becomes `report`). A folder has no
 * extension to lose, so its full name is kept even when it contains a dot
 * (`C:\Projects\v1.2` stays `v1.2`). The main process already reports folders,
 * so this helper only mirrors that rule for the browser fallback and for tests.
 */
export function dropShortcutName(target: DroppedTarget, fallbackName: string): string {
  if (target?.name) return target.name;
  if (target?.isDirectory === true) return fallbackName;
  const dot = fallbackName.lastIndexOf('.');
  return dot > 0 ? fallbackName.slice(0, dot) : fallbackName;
}
