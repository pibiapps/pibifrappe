// pibiFrappe desk bundle (app_include_js).
// Bundled by esbuild so Frappe serves it from a content-hashed URL
// (/assets/pibifrappe/dist/js/pibifrappe.bundle.<HASH>.js) and browsers
// never keep running a stale copy after a deploy. Import order matters.
import "./pibifrappe.js";
import "./pibifrappe_map_view.js";
import "./pfp_decimal_input.js";
