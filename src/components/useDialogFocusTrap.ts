import { useEffect, type RefObject } from 'react';

const FOCUSABLE_SELECTOR =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), ' +
  'textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Shared dialog focus management (pattern ported from StoreImporterModal):
 * focuses the panel when it opens, traps Tab inside it while active, and
 * restores the previously focused element on close. Panels should carry
 * tabIndex={-1} so they can receive the initial focus; when one does not,
 * the attribute is set here so focus() still lands on the panel.
 */
export function useDialogFocusTrap(
  ref: RefObject<HTMLElement | null>,
  active: boolean,
  onEscape?: () => void,
): void {
  useEffect(() => {
    if (!active) return;
    const dialog = ref.current;
    if (!dialog) return;
    if (!dialog.hasAttribute('tabindex')) dialog.setAttribute('tabindex', '-1');

    const previousFocus = document.activeElement;
    if (!dialog.contains(document.activeElement)) dialog.focus();
    return () => {
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus();
      }
    };
  }, [active, ref]);

  useEffect(() => {
    if (!active) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const dialog = ref.current;
      if (!dialog || event.defaultPrevented) return;
      if (event.key === 'Escape' && onEscape) {
        event.preventDefault();
        onEscape();
        return;
      }
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)]
        .filter((control) =>
          !control.closest('[inert]')
          && (control.tagName === 'SUMMARY' || !control.closest('details:not([open])'))
          && control.getClientRects().length > 0);
      const first = controls[0];
      const last = controls.at(-1);
      if (!first || !last) return;
      const activeElement = document.activeElement;
      const focusOutsideControls = !controls.some((control) => control === activeElement);
      if (focusOutsideControls || (event.shiftKey ? activeElement === first : activeElement === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [active, ref, onEscape]);
}
