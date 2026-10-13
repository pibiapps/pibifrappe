app_name = "pibifrappe"
app_title = "pibiFrappe"
app_publisher = "pibiCo"
app_description = "PibiCo extensions to Frappe can be activated through settings"
app_email = "pibico.sl@gmail.com"
app_license = "mit"
required_apps = ["frappe"]

# Desk assets
# -----------
# Single esbuild bundle -> content-hashed dist URL (cache-busting on every build).
# Sources: public/js/pibifrappe.js, pibifrappe_map_view.js, pfp_decimal_input.js
app_include_js = "pibifrappe.bundle.js"

doctype_js = {"Address": "public/js/address.js"}

# Jinja
# -----
jinja = {
	"filters": [
		"pibifrappe.pibifrappe.jinja.pfp_json_loads",
		"pibifrappe.pibifrappe.jinja.pfp_isodatetime",
	]
}

# Installation and session
# ------------------------
after_install = "pibifrappe.install.after_install"
boot_session = "pibifrappe.pibifrappe.boot.boot_session"

# Scheduled tasks
# ---------------
scheduler_events = {
	"daily": ["pibifrappe.pibifrappe.utils.daily_backup"],
}

# Whitelisted method aliases
# --------------------------
override_whitelisted_methods = {
	# Old URL of the Server Script «pFP SQL EXE»
	"pfp-sql-exe": "pibifrappe.pibifrappe.sql_api.execute",
}

# Fixtures
# --------
# Server Scripts are not exported: development helpers must not reach other sites (H19, H14)
fixtures = [
	{"dt": "Client Script", "filters": [["module", "in", ["pibiFrappe"]]]},
	{"dt": "Notification", "filters": [["name", "like", "pibiFrappe%"]]},
]
