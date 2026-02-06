# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What is pibiFrappe

pibiFrappe is a Frappe v15 extension app by pibiCo that enhances framework navigation, presentation, and functionality. All features are toggle-controlled via the singleton **pibiFrappe Settings** DocType. Key capabilities:

- **Slide Panel**: Right-hand iframe panel to view/create linked records without leaving the current page (configurable for PC and mobile separately)
- **Custom Map View**: Extended Leaflet map view with configurable markers, popups, and conditional styling per DocType
- **Look & Feel**: Custom Frappe Light theme colors, login page branding, and custom footer
- **Multiconnection**: Define multi-link relationships between DocTypes shown in the form dashboard
- **Backup**: Automated daily backup to Nextcloud (WebDAV) and/or FTP
- **Complex Notifications**: Extended notifications supporting cross-DocType conditions
- **SQL API**: RESTful endpoint for SQL queries (`/api/method/pfp-sql-exe`)
- **EML Import**: Import `.eml` email files as Communications on any configured DocType
- **Attachment Descriptions**: Custom `pfp_description` field on File DocType
- **Jinja Filters**: `pfp_json_loads` (JSON string to object), `pfp_isodatetime` (datetime to ISO format)
- **Spanish Localization**: CCAA/Province/Municipality/Town data, address adaptation, translation completion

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

## Architecture

### Single Module Structure

The app has one module (`pibiFrappe`) at `pibifrappe/pibifrappe/`. All DocTypes and logic live here.

### Key Entry Points

- **`hooks.py`**: Registers app-include JS (`pibifrappe.js`, `pibifrappe_map_view.js`), Jinja filters, boot session hook, daily scheduler for backups, and fixtures
- **`pibifrappe/boot.py`**: Injects `pibiFrappe Settings` into `bootinfo.pfp_settings` — all client-side JS reads feature flags from `frappe.boot.pfp_settings`
- **`public/js/pibifrappe.js`**: Main client-side script (~800 lines). Overrides `frappe.set_route` to intercept navigation for the slide panel, extends `frappe.ui.form.Attachments`, and applies Look & Feel theming. Uses `frappe.router.on("change")` for route-based features
- **`public/js/pfp_apps/slide_panel.js`**: The slide panel implementation (`pfp_apps.slide_panel` namespace). Creates a curtain overlay with two stacked iframes (main + attachment viewer). Loaded on demand via `frappe.require`
- **`public/js/pibifrappe_map_view.js`**: Overrides `frappe.views.MapView` to support configurable markers, conditional coloring, and custom popups based on `pibiFrappe Map` DocType configuration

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
| **pibiFrappe Document** | Child | Used in Table MultiSelect for EML import configuration |
| **pibiFrappe CCAA** | Regular | Spanish Autonomous Communities |
| **pibiFrappe Province** | Regular | Spanish provinces |
| **pibiFrappe Municipality** | Regular | Spanish municipalities |
| **pibiFrappe Town** | Regular | Spanish towns |

### Dual Fixtures System

- **`fixtures/`**: Standard Frappe fixtures exported via `bench export-fixtures` (Client Scripts, Server Scripts, Notifications, pibiFrappe Settings)
- **`fixtures2/`**: Spanish localization data (CCAA, provinces, municipalities, towns, system/email/navbar settings). Loaded via `load_fixtures2()` on install and from the Settings actions menu. Separate to avoid overwriting user configuration on every migration

### API Endpoints

- **`pibifrappe.api.get_doctypes_with_coordinates`**: Returns DocTypes that have both `latitude` and `longitude` fields
- **`pibifrappe.pibifrappe.utils.*`**: Geolocation (haversine, Nominatim geocoding), EML import, Communication creation, backup, translation tools, complex notifications
- **`pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.is_included`**: Checks if a DocType is included in a Table MultiSelect field in settings
- **`pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.load_fixtures2`**: Loads a specific fixture2 file by DocType name

### Client-Side Architecture

All feature flags are checked against `frappe.boot.pfp_settings` at load time. The main JS file is structured as:

1. **SSD enhancements** (responsive CSS injections based on settings flags)
2. **Route interception** (`frappe.set_route` override for slide panel)
3. **Route change handler** (multiconnection dashboard, EML import, main menu, report view expansion)
4. **Attachment override** (custom `frappe.ui.form.Attachments` class with description support)
5. **Look & Feel** (CSS variable overrides, icon color mutations)
6. **Footer** (custom HTML footer injection)

### Login Page Override

`www/login.html` + `www/login.py` override the standard Frappe login page. The Python controller reads branding settings (image, colors, font, disclaimer) from pibiFrappe Settings and passes them to the template.

### Scheduled Tasks

- **Daily**: `pibifrappe.pibifrappe.utils.enqueue_backup_nc_ftp` — enqueues backup job to `long` queue (uploads to Nextcloud WebDAV and/or FTP)

## Important Patterns

- **Feature toggling**: Every enhancement is behind a checkbox in pibiFrappe Settings. Always check the relevant flag before adding behavior
- **PC vs Mobile**: Slide panel and view features have separate toggles for desktop (`>991.98px`) and mobile
- **iframe isolation**: The slide panel uses an iframe that hides navbar/sidebar via injected CSS and MutationObserver. Navigation within the iframe is kept internal via `frappe.set_route` interception
- **`frappe._custom.original_set_route`**: The original `frappe.set_route` is preserved here for bypass when needed
- **`pfp_apps` namespace**: The slide panel lives under `frappe.pfp_apps.slide_panel` (provided via `frappe.provide`)
