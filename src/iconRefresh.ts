/** Missing or failed icon results never remove shortcuts or clear existing artwork. */
export function applyRefreshedIcons<T extends { id: number; iconPath?: string }>(apps: T[], icons: Record<number, string>): T[] {
  return apps.map(app => typeof icons[app.id] === 'string' && icons[app.id].length > 0
    ? { ...app, iconPath: icons[app.id] } : app);
}
