[Español](category-names.es.md)

# Category names and interface language

Onboarding creates the five starter categories in the chosen language. As confirmed by Carlos,
untouched preset names continue translating when the interface language changes. Category IDs and
app memberships remain stable; the stored category name and its app references change together.

## Manual names

- Renaming an editable category preserves that name across language switches, restart and backup restoration.
- New renames store `nameCustomized: true`, including names that match another stock translation.
- Editing only the color does not stop automatic translation. Renaming back to a stock name remains an explicit manual choice.
- Custom categories retain their names. “All” and “Uncategorized” are system categories and cannot be renamed through the editor.

Older backups without the marker retain the existing name-recognition rules. A historical manual name
that exactly matches a stock translation cannot be distinguished from an untouched default without
additional history. New explicit renames remove that ambiguity going forward.

## Compact All labels

The German, French, Italian and Brazilian Portuguese labels are now “Alle”, “Tout”, “Tutto” and “Todos”.
Their main headings use the same words in uppercase. Historical longer names remain recognized aliases,
so existing configurations and backups still resolve to the system category.

## Verification scope

Workspace regressions cover onboarding in every locale, repeated switches, JSON restoration, an explicit
rename matching a stock translation, color-only edits, memberships and favorite/taskbar references.
Short-label assertions check the catalog values and old aliases. They do not certify native-speaker
approval or visual layout at every window width.
