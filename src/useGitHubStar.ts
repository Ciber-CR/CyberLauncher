import { useState } from 'react';
import type { TranslationKey } from './locales';

const githubStarKeys = {
  idle: 'github_star_idle', busy: 'github_star_busy', starred: 'github_star_starred',
  opened: 'github_star_opened', error: 'github_star_error',
} satisfies Record<string, TranslationKey>;
type StarState = keyof typeof githubStarKeys;

export function useGitHubStar(request: () => Promise<string>, t: (key: TranslationKey) => string) {
  const [state, setState] = useState<StarState>('idle');
  const giveStar = async () => {
    if (state === 'busy') return;
    setState('busy');
    try { setState(await request() === 'starred' ? 'starred' : 'opened'); }
    catch (error) { console.error(error); setState('error'); }
  };
  return { giveStar, starState: state, starLabel: t(githubStarKeys[state]) };
}
