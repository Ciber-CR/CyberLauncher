import type { TranslationKey } from './locales';

type Translate = (key: TranslationKey, params?: Record<string, string>) => string;

/** History timestamps use elapsed units, with a distinct one-day message. */
export function formatRelativeTime(timestamp: number, t: Translate, now = Date.now()): string {
  const diffMins = Math.floor((now - timestamp) / 60000);
  if (diffMins < 1) return t('hud_history_just_now');
  if (diffMins < 60) return t('hud_history_mins_ago', { mins: String(diffMins) });
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return t('hud_history_hours_ago', { hours: String(diffHours) });
  const diffDays = Math.floor(diffHours / 24);
  return t(diffDays === 1 ? 'hud_history_days_ago_one' : 'hud_history_days_ago', { days: String(diffDays) });
}
