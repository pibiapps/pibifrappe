# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is pibiFrappe

pibiFrappe is a Frappe v15 extension app by pibiCo that enhances framework navigation, presentation, and functionality. All features are toggle-controlled via the singleton **pibiFrappe Settings** DocType. Key capabilities:

- **Slide Panel**: Right-hand iframe panel to view/create linked records without leaving the current page (configurable for PC and mobile separately). Includes rich file previews for DOCX, XLSX, text, code, and Markdown files
- **Custom Map View**: Extended Leaflet map view with configurable markers, popups, and conditional styling per DocType
- **Look & Feel**: Custom Frappe Light theme colors, login page branding, and custom footer
- **Multiconnection**: Define multi-link relationships between DocTypes shown in the form dashboard
- **Backup**: Automated daily backup to Nextcloud (WebDAV) and/or FTP
- **Complex Notifications**: Extended notifications supporting cross-DocType conditions
- **SQL API**: read-only endpoint over the pibiFrappe Query catalog (`/api/method/pfp-sql-exe`, alias of `pibifrappe.pibifrappe.sql_api.execute`): off unless `ncf_sql_api`, one SELECT per query, rolled back, every call logged on the query. Locking reads (`FOR UPDATE`, `LOCK IN SHARE MODE`), `INTO OUTFILE/DUMPFILE`, `SLEEP`, `BENCHMARK`, the named-lock functions, `LOAD_FILE` and `/*! */` comments are refused, and on MariaDB each query runs under `SET STATEMENT max_statement_time=30 FOR ...`. pibiFrappe Query is readable by System Manager only, so only System Managers can call it: an integration user needs a role with read on pibiFrappe Query given explicitly (none is shipped)
- **Email Import**: Import `.eml` and `.msg` email files as Communications on any configured DocType, with Message-ID deduplication and attachment hash deduplication
- **Attachment Descriptions**: Custom `pfp_description` field on File DocType
- **Jinja Filters**: `pfp_json_loads` (JSON string to object), `pfp_isodatetime` (datetime to ISO format)
- **Spanish Localization**: CCAA/Province/Municipality/Town data and address adaptation. Translations: `locale/es.po` covers only the app's own strings (regenerate with `bench generate-pot-file --app pibifrappe` and `bench update-po-files --app pibifrappe --locale es`)

## Development Commands

```bash
# Build assets (after JS/CSS changes)
bench build --app pibifrappe

# Clear cache (after DocType/settings changes)
bench --site vault.pibico.es clear-cache

# Run migrations (after JSON schema changes)
bench --site vault.pibico.es migrate

# Export fixtures (before committing UI changes)
bench --site vault.pibico.es export-fixtures

# Run tests
bench --site vault.pibico.es run-tests --app pibifrappe

# Restart (after Python changes)
bench restart
```

## Dependencies

Python dependencies are declared in `pyproject.toml` (not `requirements.txt`):

| Package | Purpose |
|---------|---------|
| **requests** | HTTP client for Nominatim geocoding and NextCloud WebDAV backup uploads |
| **html2markdown** | Converts HTML email bodies to Markdown during email import |
| **extract-msg** | Parses Microsoft Outlook .msg files for email import |

Bundled JavaScript libraries in `public/js/libs/`:

| Library | Purpose |
|---------|---------|
| **docx-preview** | Client-side DOCX rendering in slide panel attachment viewer |
| **jszip** | ZIP file handling (required by docx-preview) |
| **sheetjs (xlsx.full.min.js)** | Client-side spreadsheet parsing for XLSX/XLS/ODS/CSV preview |

## Architecture

### Single Module Structure

The app has one module (`pibiFrappe`) at `pibifrappe/pibifrappe/`. All DocTypes and logic live here.

### Key Entry Points

- **`hooks.py`**: `app_include_js = "pibifrappe.bundle.js"` (esbuild bundle of `pibifrappe.js`, `pibifrappe_map_view.js`, `pfp_decimal_input.js`, served with a content hash; functions used from outside are put on `window` at the end of `pibifrappe.js`), `doctype_js` for Address (`public/js/address.js`, helpers under `pibifrappe.address.*`), Jinja filters, boot session hook, daily backup scheduler, the `pfp-sql-exe` alias, fixtures (Client Scripts and Notifications only) and `brand_html` (pibiCo icon + "pibi**Co**", taken over from pibiaid; Frappe shows it only in the website/portal navbar when Website Settings > Brand HTML is empty, first installed app defining it wins; the desk `/app` navbar shows `app_logo_url`/Navbar Settings logo instead)
- **`pibifrappe/boot.py`**: Injects into `bootinfo.pfp_settings` only the interface switches, colours and footer listed in `BOOT_FIELDS` (never backup endpoints or logins), and the Multiconnect configuration into `bootinfo.pfp_multiconnect` when that feature is on, leaving out rows whose source or target the user cannot read. Client-side JS reads feature flags from `frappe.boot.pfp_settings`: pibiFrappe Settings is readable by System Manager only (backup fields at permlevel 1), so client code must never call `frappe.db.get_single_value` on it
- **`public/js/pibifrappe.js`**: Main client-side script (~970 lines). Overrides `frappe.set_route` to intercept navigation for the slide panel, extends `frappe.ui.form.Attachments`, and applies Look & Feel theming. Uses `frappe.router.on("change")` for route-based features
- **`public/js/pfp_apps/slide_panel.js`**: The slide panel implementation (`pfp_apps.slide_panel` namespace). Creates a curtain overlay with two stacked iframes (main + attachment viewer) using a CSS grid stack. Supports rich file previews via `_renderRichPreview()` using postMessage to communicate ArrayBuffers to sandboxed rendering iframes. Loaded on demand via `frappe.require`
- **`public/js/pibifrappe_map_view.js`**: Overrides `frappe.views.MapView` via class extension (`CustomMapView extends OriginalMapView`), hooking `render_map_data()` (the method Frappe v15 calls after `get_coords()`). The `pibiFrappe Map` config comes from `pibifrappe.api.get_map_config(doctype)` (System Manager-only doctype, served to anyone who can read the mapped doctype, cached and cleared on save/trash/rename; `table_filters` parsed server-side)

### DocTypes

| DocType | Type | Purpose |
|---------|------|---------|
| **pibiFrappe Settings** | Single | Central settings with tabs: SSD, Standard Views, Functionality, Login, Look & Feel, Backup |
| **pibiFrappe Multiconnect** | Regular | Defines multi-link relationships between DocTypes |
| **pibiFrappe Complex Notification** | Regular | Extended notifications with cross-DocType conditions |
| **pibiFrappe Map** | Regular | Map view configuration per DocType (center, zoom, markers, popup info, stylesheet) |
| **pibiFrappe Map Marker** | Child | Marker conditions for map view (color, icon based on field values) |
| **pibiFrappe Map Info** | Child | Popup field configuration for map view |
| **pibiFrappe Query** | Regular | SQL queries accessible via REST API |
| **pibiFrappe Query Type** | Regular | Query parameter type definitions |
| **pibiFrappe Route Type** | Regular | Route type definitions |
| **pibiFrappe Document** | Child | Used in Table MultiSelect for email import DocType configuration |
| **pibiFrappe CCAA** | Regular | Spanish Autonomous Communities |
| **pibiFrappe Province** | Regular | Spanish provinces |
| **pibiFrappe Municipality** | Regular | Spanish municipalities, named by the 5-digit INE code (`ine_code`); the name is not unique (homonyms), the Link shows `municipality` as title |
| **pibiFrappe Town** | Regular | Spanish towns, named `{INE code}-{town}`; `municipality` links the INE code, `municipality_name`/`province`/`ccaa`/`title` ("TOWN - MUNICIPALITY (PROVINCE)", shown in Link fields) are kept by the controller |

### Fixtures and reference data

- **`fixtures/`**: Standard Frappe fixtures exported via `bench export-fixtures` (Client Scripts with `module == "pibiFrappe"`, Notifications named `pibiFrappe%`). Server Scripts are not exported. Fixtures never delete: removing a record from them needs a patch (see `patches/v15_0/`)
- **`pibifrappe/notification/`**: standard Notifications synced on migrate (not fixtures). `[pbc] Recordatorios` (ToDo, Days Before on `date`, 0 days, mail to `owner`, taken over from pibiaid) ships `enabled: 0` with empty sender (default outgoing account). Sync re-inserts it when missing and overwrites it when the file's `modified` is newer; a standard Notification can only be saved enabled with developer_mode, so enable it per site with `frappe.db.set_value`. The `.py` (`get_context`) is required: sending imports it
- **`data/`**: Spanish reference data (route types, CCAA, provinces, municipalities, towns). Loaded by `pibifrappe.reference_data.load_reference_data()` from `after_install` and the patch `v15_0.load_reference_data`: it inserts missing rows with `frappe.db.bulk_insert` and, with `update_existing=True` (used by the H6 patch), corrects shipped fields of existing rows with `bulk_update`; it never deletes and is not callable from the web. Patch `v15_0.rename_municipality_town_by_ine` moved existing sites to the INE naming, rewriting every Link and Dynamic Link (log in `sites/<site>/logs/pibifrappe.log`). Site settings (System, Website, Navbar Settings, Email Domain, Email Template) are not shipped: they belong to each site

### API Endpoints

Whitelisted methods in **`pibifrappe.pibifrappe.utils`**:
- `import_email_file(doctype, docname, file_name, email_file=None)` — Unified .eml/.msg parser with Message-ID deduplication and attachment content-hash deduplication. `file_name` is the uploaded File's name (several Files can share a URL with pibidrive dedup; the URL alone is accepted only when exactly one File has it); the bytes are read with `File.get_content()`, so external storage works. Requires write permission on the target document and read permission on that File
- `create_communication(args)` — Creates Communication document from parsed email data with threading support. Requires write permission on the referenced document
- `haversine(lon1, lat1, lon2, lat2)` — Distance in meters between two coordinates (pure maths, any logged-in user)
- `get_coordinates_from_address(...)` — Nominatim geocoding
- `enqueue_backup_nc_ftp(forced_exec)` — Enqueues backup job to `long` queue (System Manager only; a queued backup is not queued twice)
- `send_complex_notification(code, recipient_email, subject, message, doc, user_group, additional_data)` — Creates a pibiFrappe Complex Notification with optional User Group recipients. `doc` is a Document or a dict (Server Scripts); from outside (HTTP, not a Server Script) a dict needs create permission on pibiFrappe Complex Notification
- `get_json_doc(doc, additional_data)` — JSON of a Document or dict merged over a copy of `additional_data` (Server Scripts)
- `clear_document_cache(doctype)` — Clears all caches for a DocType (System Manager only)

Other whitelisted methods:
- **`pibifrappe.api.get_doctypes_with_coordinates`**: Returns DocTypes that have both `latitude` and `longitude` fields (used by Map configuration)
- **`pibifrappe.api.get_map_config(doctype)`**: pibiFrappe Map config for the map view (see above)
- **`pibifrappe.pibifrappe.sql_api.execute(code, params)`** (`/api/method/pfp-sql-exe`): read-only SQL API (see above)
- **`pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.is_included(docfield, doctype)`**: Checks if a DocType appears in a Table MultiSelect field in settings. Only the fields in `IS_INCLUDED_DOCFIELDS` (today `ncf_import_eml`) are answered, any other raises PermissionError; add a field there when the desk needs it

### Client-Side Architecture

All feature flags are checked against `frappe.boot.pfp_settings` at load time. The main JS file is structured as:

1. **Main menu pre-build** — Clones workspace sidebar into `window.pfp_main_menu` in background on app init
2. **SSD enhancements** — Responsive CSS injections based on settings flags (list view horizontal scroll, sidebar behavior)
3. **Route interception** — `frappe.set_route` override for slide panel (view links, create links, list record view, file attachments)
4. **Route change handler** — Report view expansion, main menu toggle, multiconnection dashboard, email import action. The attachment click interception is a single capture listener registered once at load
5. **Attachment override** — Custom `frappe.ui.form.Attachments` class with `pfp_description` support and description edit dialog
6. **Look & Feel** — CSS variable overrides for Light theme, SVG icon color mutations
7. **Footer** — Custom HTML footer injection on Form/List views

### Slide Panel Internals

The slide panel uses two stacked iframes in a CSS grid (`grid-template-areas: "iframe"`) — one for document navigation, one for file preview. Key mechanics:

- **Iframe reuse**: After initial load, subsequent navigations call `iframe.contentWindow.frappe._custom.original_set_route(url)` instead of reloading the full page
- **Navbar hiding**: Injected CSS + MutationObserver in the iframe to suppress navbar/sidebar
- **Rich file preview**: previews built from file contents (DOCX, XLSX, Markdown, text) render through `_setSandboxedDoc()` in an iframe with `sandbox="allow-scripts allow-downloads allow-popups"` (no same origin); DOCX and XLSX receive the ArrayBuffer by `postMessage`, and the parent only accepts the ready message from its own frame. Real files (PDF, images) load by URL without sandbox, because browsers refuse PDFs in sandboxed frames
- **Modal z-index**: Dynamic z-index fixes are injected/removed when the panel opens/closes to ensure modals appear above the panel

### Login Page Override

`www/login.html` only chooses the template: with **Custom login page** (`login_custom_page`) off it extends Frappe's own `frappe/www/login.html`; with it on it extends `templates/pfp_login.html`. `www/login.py` (`get_context`) always builds Frappe's context and, only when the switch is on, adds the branding from pibiFrappe Settings (image, blur, colors as RGB components, font family, disclaimer). `templates/pfp_login.html` extends Frappe's login and only adds styles and wraps `page_content` (image panel, disclaimer). Settings values that reach the public page are escaped/validated (colours `#RRGGBB`, URLs https:// or relative, CSS-safe font). The disclaimer supports both structured fields (tagline, copyright, terms/privacy URLs) and custom HTML mode (System Manager-authored, rendered with Frappe's sandboxed Jinja).

### Scheduled Tasks

- **Daily**: `pibifrappe.pibifrappe.utils.daily_backup` — enqueues the backup job to the `long` queue (uploads the database, and the files if enabled, to Nextcloud WebDAV and/or FTP with weekday-rotated filenames). FTP is FTPS (explicit TLS) unless **Use FTPS** (`ftp_tls`, Backup tab, default on; patch `set_ftp_tls_default` sets it on existing sites) is unchecked, which allows plain FTP knowingly. A failure is never silent: `report_backup_failure` writes an Error Log and notifies every System Manager (Notification Log, e-mailed per their settings); a failing FTP file is reported without stopping the others. `site_config.json` is never uploaded: keep the site encryption key safe separately, restores need it

## Important Patterns

- **Feature toggling**: Every enhancement is behind a checkbox in pibiFrappe Settings, and every checkbox defaults to off: a new install changes nothing until a feature is switched on. Always check the relevant flag before adding behavior. The Address customizations (Spanish address fields, latitude and longitude) are schema and are active from install
- **PC vs Mobile**: Slide panel and view features have separate toggles for desktop (`>991.98px`) and mobile. The breakpoint `991.98px` is used consistently
- **iframe isolation**: The slide panel uses an iframe that hides navbar/sidebar via injected CSS and MutationObserver. Navigation within the iframe is kept internal via `frappe.set_route` interception
- **`frappe._custom.original_set_route`**: The original `frappe.set_route` is preserved here for bypass when needed (both in parent and iframe contexts)
- **`pfp_apps` namespace**: The slide panel lives under `frappe.pfp_apps.slide_panel` (provided via `frappe.provide`)
- **`window.pfp_main_menu` / `window.pfp_main_menu_ready`**: Pre-built workspace sidebar is cached globally and cloned into each sidebar injection to avoid single-node DOM moves
- **Deduplication**: Email import uses Message-ID to detect duplicate emails and MD5 content hashing to deduplicate attachments per record
- **`isInIframe` guard**: `window.self !== window.top` is checked at the top of `pibifrappe.js` to prevent slide panel features from activating inside the iframe itself
