## pibiFrappe

PibiCo extensions for Frappe can be enabled in the settings.

- This application enables framework improvements related to navigation and presentation, as well as extending the functionality of the main Frappe V15 modules.

- Improves navigation and user experience by enabling a right-hand panel to display or create linked records without changing the current view.

- Ships Spanish reference data (autonomous communities, provinces, municipalities, towns, route types), loaded on install.

- Translates its own strings to Spanish (`locale/es.po`); Frappe's own translations are left alone.

- Adapts addresses for use in Spain.

- Gives the system the pibiCo corporate image, starting with the login screen.

- Allows you to configure a custom look and feel for the client in the light template.

- Enables backups to Nextcloud and/or a remote terminal via FTP (FTPS by default). It doesn't need to be the same Nextcloud server with which the file management is integrated.

- Extends Frappe's Notification functionality, allowing complex conditions that require information from more than one DocType.

- Incorporates new Jinja filters (e.g. pfp_json_loads, which transforms a JSON string field into an object with data).

In the first tab of the pibiFrappe settings, you can view the catalog of enhancements. Every enhancement is off after installation: a new install changes nothing until a feature is switched on, one at a time. pibiFrappe Settings can only be read and edited by System Managers. From the actions menu, you can:
- Define multi-connections between DocTypes
- Customize the map view of DocTypes with geolocation
- Define read-only SQL queries exposed through `/api/method/pfp-sql-exe` (off by default, a single SELECT per query, no locking reads, SLEEP/BENCHMARK or lock functions, 30 s time limit on MariaDB; access through read permission and User Permissions on the query type: pibiFrappe Query is readable by System Manager only, so integration users need a role with read on it given explicitly)

### Installation

```bash
bench get-app <repository> --branch v15
bench --site <site> install-app pibifrappe
bench build --app pibifrappe
bench --site <site> clear-cache
```

On a site that already had pibifrappe, `bench --site <site> migrate` runs the v15 patches: reference data, the Address `image` field moved to `pfp_image`, and removal of the old Address Client Script, `pFP SQL EXE` Server Script and translation helper Server Scripts.

### Changelog

- **Backup over FTP**: uploads use FTPS (explicit TLS) by default. A server that only offers plain FTP no longer receives backups until **Use FTPS (explicit TLS)** is unchecked in pibiFrappe Settings > Backup (credentials and backups then travel unencrypted). Any backup failure is logged in Error Log and notified to System Managers.

### Requirements

Since recent versions of Frappe no longer support `requirements.txt`, all Python dependencies are declared in `pyproject.toml`.

| Package | Purpose |
|---------|---------|
| **requests** | HTTP client for Nominatim geocoding API and NextCloud WebDAV backup uploads |
| **html2markdown** | Converts HTML email bodies to Markdown during EML file import |
| **extract-msg** | Parses Microsoft Outlook .msg files for email import |

Dependencies are installed automatically via `bench get-app` or `pip install -e .`.

The following JavaScript libraries are bundled in `public/js/libs/`:

| Library | Purpose |
|---------|---------|
| **docx-preview** | Client-side DOCX rendering with headers, footers, and full formatting |
| **jszip** | ZIP file handling (required by docx-preview) |
| **sheetjs** | Client-side spreadsheet parsing for XLSX, XLS, and ODS preview |

#### License

MIT