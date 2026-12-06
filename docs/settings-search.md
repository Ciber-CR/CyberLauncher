[Español](settings-search.es.md)

# Search in Settings

The drawer title is now simply “Settings”, translated in every shipped language. The search field
searches the currently available settings across all six tabs, including labels, descriptions,
accessible names and placeholders. It ignores case and accents, and all query words must match
within the same settings block.

## Finding a setting

- Nonmatching blocks are hidden while searching. The active tab remains in the sidebar; other tabs appear when they have matches.
- Buttons above the content let you open another matching tab while retaining the query.
- The counter and previous/next buttons navigate matches in the active tab. Visible matching text is highlighted when the browser supports it; filtering and navigation also work without highlighting.
- Clearing the query restores the settings blocks. Closing and reopening Settings starts with an empty search.

## Keyboard and editing

- `Ctrl+F` focuses and selects the settings query. It stays out of the way while a shortcut is being recorded or another dialog is open.
- `Enter` goes to the next match and `Shift+Enter` to the previous one. With no current-tab matches, `ArrowDown` opens the first matching tab.
- `Escape` clears a nonempty query before closing Settings. A text context menu or higher-priority confirmation retains its existing Escape handling.
- The search field uses the existing styled text menu for Undo, Redo, Cut, Copy, Paste, Select all and Delete, with the same applicability rules as other editable fields.

## Maintenance and verification

Search reads the rendered settings blocks rather than a separately maintained key list. Inactive tab
bodies are mounted only while a query exists and remain hidden and outside the tab order until selected.
Changed controls and live language updates refresh results without replacing React-owned text nodes.

DOM regressions cover all six catalogs, repeated General groups, inactive tabs, accent offsets, disabled
navigation, dynamic text, highlight cleanup, shortcut recording and actual search edits through the shared
context menu. They run in the localization suite and smoke. DOM tests do not establish a full visual
review of every language and window width.

The native accessibility check confirmed the short title, cross-tab results for “RAM”, keyboard
navigation to Appearance, and restoration after clearing the query in the normal English profile.
Screenshot capture timed out and pointer input was unavailable, so visual layout and pointer interaction
across the six languages remain unverified. The shared context menu and match navigation passed DOM tests.
