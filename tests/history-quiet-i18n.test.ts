import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LANGUAGES, type LanguageCode } from '../shared/i18n/languages';
import { translate } from '../shared/i18n/translate';
import { translations } from '../shared/i18n/catalogs';
import { formatRelativeTime } from '../src/historyRelativeTime';
import { createQuietHoursAction } from '../src/components/companion/quietHoursAction';

const expected: Record<LanguageCode, { one: string; two: string; enable: string; disable: string; oldSound: string }> = {
  en: { one: '1 day ago', two: '2 days ago', enable: 'Enable quiet hours', disable: 'Disable quiet hours', oldSound: 'Enable Sound' },
  es: { one: 'Hace 1 día', two: 'Hace 2 días', enable: 'Activar horario silencioso', disable: 'Desactivar horario silencioso', oldSound: 'Activar Sonido' },
  de: { one: 'vor 1 Tag', two: 'vor 2 Tagen', enable: 'Ruhezeiten aktivieren', disable: 'Ruhezeiten deaktivieren', oldSound: 'Ton aktivieren' },
  fr: { one: 'il y a 1 jour', two: 'il y a 2 jours', enable: 'Activer les heures calmes', disable: 'Désactiver les heures calmes', oldSound: 'Activer le son' },
  it: { one: '1 giorno fa', two: '2 giorni fa', enable: 'Attiva ore di silenzio', disable: 'Disattiva ore di silenzio', oldSound: 'Attiva audio' },
  pt: { one: 'há 1 dia', two: 'há 2 dias', enable: 'Ativar horário de silêncio', disable: 'Desativar horário de silêncio', oldSound: 'Ativar som' },
};

for (const { code } of LANGUAGES) {
  const t = (key: Parameters<typeof translate>[1], params?: Record<string, string>) => translate(code, key, params);

  test(`history in ${code} keeps elapsed-unit boundaries and uses singular only for one day`, () => {
    const now = Date.UTC(2026, 11, 4, 12);
    const minute = 60000, hour = 60 * minute, day = 24 * hour;
    const cases: Array<[number, string]> = [
      [0, t('hud_history_just_now')],
      [minute - 1, t('hud_history_just_now')],
      [minute, t('hud_history_mins_ago', { mins: '1' })],
      [hour - 1, t('hud_history_mins_ago', { mins: '59' })],
      [hour, t('hud_history_hours_ago', { hours: '1' })],
      [day - 1, t('hud_history_hours_ago', { hours: '23' })],
      [day, expected[code].one],
      [day + 12 * hour, expected[code].one],
      [2 * day - 1, expected[code].one],
      [2 * day, expected[code].two],
      [21 * day, t('hud_history_days_ago', { days: '21' })],
      [365 * day, t('hud_history_days_ago', { days: '365' })],
    ];
    for (const [age, output] of cases) {
      const actual = formatRelativeTime(now - age, t, now);
      assert.equal(actual, output, `${code}: ${age} elapsed milliseconds`);
      assert.doesNotMatch(actual, /\{\w+\}/);
    }
  });

  for (const enabled of [false, true]) {
    test(`CyberBot in ${code} names ${enabled ? 'disabling' : 'enabling'} the configured quiet-hours schedule`, () => {
      const label = enabled ? expected[code].disable : expected[code].enable;
      const opposite = enabled ? expected[code].enable : expected[code].disable;
      // Both overnight and daytime schedules use the enabled preference, not a volume state.
      for (const schedule of [{ from: '22:00', to: '07:00' }, { from: '12:00', to: '13:00' }]) {
        let quietHours = { enabled, ...schedule };
        let toggles = 0;
        const action = createQuietHoursAction(t, quietHours.enabled, () => {
          toggles++;
          quietHours = { ...quietHours, enabled: !quietHours.enabled };
        });
        assert.equal(action.label, label);
        assert.equal(action.shortLabel, label);
        assert.notEqual(action.label, expected[code].oldSound);
        assert.equal(action.description, translations[code].cyberbot_prompt_action_quiet_desc);
        action.run();
        assert.equal(toggles, 1, 'The command must invoke the supplied toggle exactly once');
        assert.deepEqual(quietHours, { enabled: !enabled, ...schedule }, 'Toggling must retain the configured interval');
        assert.equal(createQuietHoursAction(t, quietHours.enabled, () => {}).label, opposite);
      }
      const fullKey = enabled ? 'cyberbot_prompt_action_quiet_disable' : 'cyberbot_prompt_action_quiet_enable';
      assert.equal(t(fullKey), label, 'Search/action feedback must agree with the visible quick action');
    });
  }
}
