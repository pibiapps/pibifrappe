## pibiFrappe

PibiCo extensions for Frappe can be enabled in the settings.

- This application enables framework improvements related to navigation and presentation, as well as extending the functionality of the main Frappe V15 modules.

- Improves navigation and user experience by enabling a right-hand panel to display or create linked records without changing the current view.

- Allows you to import the typical pibiCo configuration for Spanish clients.

- Completes the Spanish translation of Frappe.

- Adapts addresses for use in Spain.

- Gives the system the pibiCo corporate image, starting with the login screen.

- Allows you to configure a custom look and feel for the client in the light template.

- Enables backups to Nextcloud and/or a remote terminal via FTP. It doesn't need to be the same Nextcloud server with which the file management is integrated.

- Extends Frappe's Notification functionality, allowing complex conditions that require information from more than one DocType.

- Incorporates new Jinja filters (e.g. pfp_json_loads, which transforms a JSON string field into an object with data).

In the first tab of the pibiFrappe settings, you can view the catalog of enhancements, which are enabled by default upon installation. From the actions menu, you can:
- Define multi-connections between DocTypes
- Customize the map view of DocTypes with geolocation
- Define SQL queries with access via REST API
- Load the standard pibiCo configuration for Spain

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