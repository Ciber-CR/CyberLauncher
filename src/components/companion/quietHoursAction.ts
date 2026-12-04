import type { TranslationKey } from '../../locales';

type Translate = (key: TranslationKey, params?: Record<string, string>) => string;

/** The command toggles schedule enablement, regardless of the current clock time. */
export function createQuietHoursAction(t: Translate, enabled: boolean, onToggle: () => void) {
  return {
    label: enabled ? t('cyberbot_prompt_action_quiet_disable') : t('cyberbot_prompt_action_quiet_enable'),
    shortLabel: enabled ? t('cyberbot_prompt_action_quiet_disable_short') : t('cyberbot_prompt_action_quiet_enable_short'),
    description: t('cyberbot_prompt_action_quiet_desc'),
    run: onToggle,
  };
}
