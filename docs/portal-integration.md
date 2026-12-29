# Olama employee portal 1.2

The employee home page uses the existing WordPress route `admin.php?page=olama-dashboard`. The HTML file alongside this document is a design prototype with sample data. The WordPress implementation uses `admin/employee-portal.php`, `admin/views/portal.php`, and the two portal assets.

## Installation and language

Deploy Olama Core and Dashboard together with the companion plugin changes. The school default language in `olama_school_settings.default_lang` controls the ERP. If unset, the resolver reads the WordPress site language. Regional Arabic locales select Arabic. Other locales default to English. Login follows Core when active. Its independent language switch is available only without Core.

Core exposes `olama_erp_language()`, `olama_erp_rtl()`, `olama_erp_text()`, and `window.olamaLocale.translate()` on supported screens. Add shared text to `olama-core/includes/portal-strings.php`. Use `olama_erp_ui($source, $module)` for module labels. The UTF-8 catalogs in `olama-core/languages/erp/` are keyed by target language and original UI string. Preserve format placeholders and review translations in context. For legacy controls the browser translates known exact labels. New views should use translated source strings and logical CSS properties. Keep database content, personal names, document bodies and field values separate from interface strings.

## Registering a destination

Use the existing `olama_dashboard_cards` filter. Supply a unique card ID, labels, icon, capability, active state, primary URL and submenu array. Each submenu needs a permanent ID, a URL, a capability and labels. Keep the normal WordPress menu registration and the destination's own permission checks. Example fields for an existing action follow.

```php
$card['labels'] = ['en'=>'Inventory', 'ar'=>'المخزون'];
$card['category'] = 2;
$action['id'] = 'stores.books_withdrawal';
$action['labels'] = ['en'=>'Issue textbooks', 'ar'=>'صرف الكتب المدرسية'];
```

Categories 1 through 4 represent academics, operations, communication and system tools. Explicit labels take priority over the shared catalog and discovered menus. A new legacy action without translations initially shows its registered menu label. Add both translations when publishing the action. Keep IDs stable when URLs change. Existing pins stay in the `olama_dashboard_quick_actions` user metadata. The portal hides unavailable destinations and retains dormant IDs.

The `olama_portal_tasks` and `olama_portal_schedule` filters receive the current collection, WordPress user and allowed actions indexed by ID. Task keys are action IDs and values are short status strings. A nonempty status appears under notifications. Schedule rows contain time, title, location and action ID in that order. Providers must enforce record-level access before computing counts or events. Unknown or inaccessible action IDs are excluded.

## Refresh behavior

The portal uses the full WordPress admin menu for the current employee. An update changes the revision, and an administrator visiting a normal admin screen completes any pending Users registry refresh. The visible portal refreshes on focus, browser history restoration, same-browser revision signals and every 30 seconds. The server compares the previous response hash against current, permission-filtered data. Changes to language or frontend assets trigger a full reload. The attendance summary has its own 30-second cache. Background tabs check again when visible.

## Verification and fallback

Run `php tests/portal-language.php`, `php tests/menu-registry.php` and `php tests/attendance-monitor.php` from the dashboard directory. The language check expects the sibling Core checkout. Verify both languages with an administrator and a restricted employee, including a saved shortcut and a permission change. Define `OLAMA_LEGACY_HUB` as `true` in WordPress configuration to restore the old home view without deleting pins.
