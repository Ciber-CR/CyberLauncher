[Español](cyberbot-behavior.es.md)

# CyberBot expression and rest behavior

Automatic idle expressions now stay visible at least three times as long as before. This applies to
the integrated and floating avatars. User interaction, messages, dragging, important notices and sleep
can still interrupt a face; the change does not delay an alert to finish an idle animation.

## Timing

| Behavior | Current timing |
| --- | --- |
| Neutral idle face | 16.5–25.5 seconds |
| Occasional expressive face | 9.6–14.4 seconds |
| Status screen | 33–42 seconds, or at least three times its measured reading duration when longer |
| Earliest eligibility for another status screen | Six minutes |
| Sleep eligibility after uninterrupted inactivity | 15–20 seconds |
| Integrated-avatar rest | 45–60 seconds |
| Floating-avatar rest | 135–180 seconds, retaining its existing threefold rest multiplier |

Sleep is interruptible. Activity, messages and busy UI retain their wake/pause behavior. Reading a status
screen defers sleep until the reading pass finishes, without resetting or starving the idle deadline.
These are scheduler ranges, not promises to ignore interaction or suppress alerts for a fixed interval.

## Smile removal

- The smile face is absent from random rotation and the review selector.
- Older `happy` emotion payloads resolve to the focused face at the shared renderer boundary.
- Smiling mouth paths are removed from the other front expressions; the rear visor uses its neutral sentinel artwork.
- Integrated, floating, speech and direct-render paths share the same no-smile behavior.

## Verification scope

Deterministic timer regressions check the new minimum/maximum sleep and rest boundaries, immediate wake,
the floating rest multiplier and threefold expression holds, including long status messages. Rendered
production-artwork tests check both avatars, legacy payloads and the removal of front/rear smile paths.
These regressions run in the normal CyberBot suite and smoke. They do not establish a complete visual
review of the app or native linguistic approval of translated text.
