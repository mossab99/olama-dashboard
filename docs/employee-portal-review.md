# Olama employee portal review

The first screen should answer three questions. What needs my attention? Where do I go next? How do I open the tools I use most? The current screen spends most of its space describing installed plugins. A teacher can see a list of tools and still have to work out which class needs attendance.

[Open the interactive mockup](employee-portal.html). It starts in Arabic. Use the language control to switch direction, the profile to preview a teacher, and the bell as an administrator to simulate a Transportation update. Use Ctrl+K to search in either language. Data, permissions, schedules, and updates are simulated. No school records or WordPress settings are changed.

## What to change first

1. **Give every destination one identity and two names.** Keep the existing action IDs and saved pins. Add an explicit employee-facing title and the owning app to each shortcut. Use the same labels in search results, notifications, menus, and accessible names.
2. **Make Olama follow one language.** Use the school language shown in Settings as the ERP default, with the WordPress site locale as fallback when unset. If WordPress Site Language is intended to be authoritative, make the school selector inherit it. Avoid two independent mandatory choices. The language switch in the mockup is for comparison.
3. **Make the application list update automatically.** Build it from active plugin declarations. Send updated data to open sessions when the available actions change.
4. **Put employee work first.** Show role-specific tasks with deadlines, a schedule, and a short editable set of pins. Group the complete directory by purpose. Keep diagnostics, inactive plugins, refresh controls, and technical status on a separate administrator page. Preserve an explicit route back to WordPress for authorized administrators.

## Findings in this checkout

| Observation | Evidence | Consequence |
|---|---|---|
| Language is selected in several places | School reads `olama_school_settings.default_lang` in `olama-school/includes/class-helpers.php`. Transportation reads `olama_transportation_settings.language` in `olama-transportation/includes/class-i18n.php`. [The hub](../admin/views/hub.php) uses WordPress translations and `is_rtl()`. | The same request can produce English shell text, Arabic app names, and the wrong reading direction. The school setting in the screenshot is distinct from WordPress Site Language. |
| Menu discovery changes the display text | [The controller](../admin/class-olama-dashboard-admin.php) combines built-in cards and `olama_dashboard_cards`. Its `sync_plugin_menus()` then overwrites some card and action names with the current menu text. | Labels depend on whichever plugin rendered the menu. Descriptions and labels can come from different languages. |
| Different pins look identical | `school.dashboard`, `stores.dashboard`, and `oracle.dashboard` all default to “Dashboard”. The quick-action renderer prints the action label without its owner. | A saved ID can be correct while the user still cannot tell where it goes. |
| Update handling is request-based | The controller clears a saved menu and marks a refresh pending on upgrade, activation, or deactivation. A later `admin_init` consumes it. [The client](../assets/js/hub.js) updates pins but has no live catalog subscription. | A page already on screen keeps its old data. A normal admin page does capture live menus. This review did not reproduce a specific failed upgrade after a full reload. |
| The shared snapshot has limited validation | Only an administrator saves the menu snapshot. The fallback compares active plugin paths. The Users registry calls menu discovery during refresh only if `admin_menu` has fired. | A version change can leave the same path. An AJAX request can consume pending work without a complete menu. Treat the saved snapshot as a compatibility fallback. |

## Example shortcut copy

| Existing ID | English action · application | Arabic action · application |
|---|---|---|
| `school.dashboard` | School overview · School management | ملخص المدرسة · إدارة المدرسة |
| `stores.dashboard` | Stock overview · Inventory | ملخص المخزون · المخزون |
| `oracle.dashboard` | Sync overview · Oracle sync | ملخص المزامنة · مزامنة أوراكل |
| `school.settings` | Edit school settings · School management | تعديل إعدادات المدرسة · إدارة المدرسة |

Use a verb only when the destination supports that action. Keep overview pages clearly labeled as overviews. When a route moves, retain its ID or provide an alias. Hide removed or unauthorized actions without silently redirecting them elsewhere.

## Implementation sequence

**Shared catalog.** Extend the existing registration hooks and reuse the Olama Users permission registry. Each plugin supplies module and action IDs, translation keys with Arabic and English text, a destination, category, icon, and required permission. Resolve labels at render time. Use menu discovery to verify routes and support older plugins. A discovered menu string must not overwrite an explicit translated label. Store only stable IDs for pins. Build one lookup per request.

**Language coverage.** Provide one shared resolver for PHP, JavaScript, AJAX, menu registration, and the portal. Apply direction to scoped Olama screens and use logical CSS properties. Include dates, weekday choices, table headers, errors, empty states, and settings tabs. Validate both translations in plugin tests. Report missing translations to administrators and keep the last approved translation for that language during migration. Use the configured school name for each language. Do not translate user-entered names. Leave unrelated WordPress plugins alone.

**Freshness.** Increment a catalog revision on plugin lifecycle events, translation or language changes, and permission changes. Include a fingerprint of plugin versions and declared actions to catch deployments outside the WordPress updater. Rebuild from the newly loaded plugin code, and mark the revision ready only after a successful rebuild. Recheck permissions on the server for every destination and response. Never reuse one administrator's visible actions as another user's allowed list.

**Open tabs.** For immediate updates, push a revision notification through a server event stream if hosting supports it. On notification, fetch the signed-in employee's permitted catalog and update the directory, search, and pins together. A simpler first release can check on tab focus and every 30 seconds while visible. Show the actual refresh time and retry on failure. Polling has a delay. Task counts and schedules need separate data from their owning plugins.

**Rollout.** Pilot School, Inventory, and Transportation across both languages. Add the other modules once the contract works. Keep the old hub available during the pilot. Test with an administrator, teacher, and accountant. For each role, switch language, rename and move a pinned action, update a plugin without changing its directory, and revoke an action while the tab is open. Verify the same result on reload, after a pin request, and in a second session.
