[Español](cyberbot-workflow.es.md)

# Resume CyberBot

Start a new session in the CyberLauncher project. Durable context lives in this repository: this guide,
[the design and verification history](cyberbot-design-review.md), the tests and the shared implementation.
Do not rely on another session remembering the conversation or keeping temporary processes and profiles alive.

You can start the work with this message:

> Resume CyberBot following docs/cyberbot-workflow.md and docs/cyberbot-design-review.md. Use the Electron
> review with an isolated profile and the real launcher and floating bot components. Keep the approved design
> and check the changes inside the app. I want to adjust: [detail].

From the project root:

```powershell
npm run build
npm run cyberbot:review
```

The window runs the real App. Select **Real behavior** to test interactions; inspection holds expressions and
suspends part of the automatic behavior. **Hide controls** lets you review the result without the inspection
panel.

For local automation and diagnostics:

```powershell
npm run cyberbot:review:inspect
npm run test:cyberbot
npm run lint
```

The inspect variant opens CDP on 127.0.0.1:9445 and Vite on 127.0.0.1:4321. Before reusing an instance, check
that it belongs to this review. Before changing data in tests, confirm that `getConfigPath` points to the
temporary `CyberLauncher-CyberBot-review-*` profile and its `data` subfolder. The review copies appearance,
organization and icons; it excludes scheduled tasks and disables updates, backups and automatic alerts. Do not
change the installed profile for testing.

Close the instance from its tray **Exit** menu or with Ctrl+C in its terminal. The window close button only
hides it. If a port is busy, identify its owner: do not close Electron processes indiscriminately or delete
profiles.

The current reference is `src/components/companion/`, especially `approved/ApprovedCyberBotAvatar.tsx`,
`cyberbot-approved.svg` and the integration layers. The launcher and floating notifications use the same
avatar. The original HTML in `artifacts/` is a private historical reference, not a build dependency. Do not
modify it or run a new extraction for ordinary changes: it could replace later progress. `AGENTS.md` and
`artifacts/` must remain private and untouched.

Verify the affected flow in the real App, both languages when text changes, reduced motion and the relevant
notice priorities. Use tests for behavior and measurements or screenshots for appearance. Document what was
verified and what remains pending; a static screenshot does not prove that an animation works.
