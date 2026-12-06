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
 * Folder drops are not supported: folders are added from the Add drawer or the
 * system indexer. Keep this rule in one place so the renderer and its tests
 * agree on what a drop is allowed to create.
 */
export function isFolderDrop(target: DroppedTarget): boolean {
  return target?.isDirectory === true;
}
