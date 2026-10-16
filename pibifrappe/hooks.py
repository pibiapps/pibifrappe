app_name = "pibifrappe"
app_title = "pibiFrappe"
app_publisher = "pibiCo"
app_description = "PibiCo extensions to Frappe can be activated through settings"
app_email = "pibico.sl@gmail.com"
app_license = "mit"
required_apps = ["frappe"]

# Brand
# -----
# Portal/website navbar brand (frappe.get_hooks("brand_html")[0]: first installed app that defines it,
# only while Website Settings > Brand HTML is empty). The desk (/app) navbar shows app_logo_url instead.
brand_html = (
	'<div><img style="max-height: 45px;" src="/assets/pibifrappe/images/pibico_icon.svg"> '
	'pibi<strong style="color: #4682b4;">Co</strong></div>'
)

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
after_migrate = "pibifrappe.pibifrappe.after_migrate.after_migrate"
boot_session = "pibifrappe.pibifrappe.boot.boot_session"

# Scheduled tasks
# ---------------
scheduler_events = {
	"daily": ["pibifrappe.pibifrappe.utils.daily_backup"],
	"weekly": ["pibifrappe.pibifrappe.utils.weekly_backup"],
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
	{"dt": "Email Template", "filters": [["name", "like", "pibiFrappe%"]]},
	# Project/Task only: the Address setters of the module ship in custom/address.json
	{
		"dt": "Property Setter",
		"filters": [["module", "=", "pibiFrappe"], ["doc_type", "in", ["Project", "Task"]]],
	},
]
