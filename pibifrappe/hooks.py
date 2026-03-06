app_name = "pibifrappe"
app_title = "pibiFrappe"
app_publisher = "pibiCo"
app_description = "PibiCo extensions to Frappe can be activated through settings"
app_email = "pibico.sl@gmail.com"
app_logo_url = "/assets/pibifrappe/images/frappe-framework-logo.svg"
app_license = "mit"
# required_apps = []

# Includes in <head>
# ------------------
import pibifrappe.overrides.customize_form

# include js, css files in header of desk.html
# app_include_css = "/assets/pibifrappe/css/pibifrappe.css"
app_include_js = [
    "/assets/pibifrappe/js/pibifrappe.js",
    "/assets/pibifrappe/js/pibifrappe_map_view.js"
]

# include js, css files in header of web template
# web_include_css = "/assets/pibifrappe/css/pibifrappe.css"
# web_include_js = "/assets/pibifrappe/js/pibifrappe.js"

# include custom scss in every website theme (without file extension ".scss")
# website_theme_scss = "pibifrappe/public/scss/website"

# include js, css files in header of web form
# webform_include_js = {"doctype": "public/js/doctype.js"}
# webform_include_css = {"doctype": "public/css/doctype.css"}

# include js in page
# page_js = {"page" : "public/js/file.js"}

# include js in doctype views
# doctype_js = {"doctype" : "public/js/doctype.js"}
# doctype_list_js = {"doctype" : "public/js/doctype_list.js"}
# doctype_tree_js = {"doctype" : "public/js/doctype_tree.js"}
# doctype_calendar_js = {"doctype" : "public/js/doctype_calendar.js"}

# Svg Icons
# ------------------
# include app icons in desk
# app_include_icons = "pibifrappe/public/icons.svg"

# Home Pages
# ----------

# application home page (will override Website Settings)
# home_page = "login"

# website user home page (by Role)
# role_home_page = {
# 	"Role": "home_page"
# }

# Generators
# ----------

# automatically create page for each record of this doctype
# website_generators = ["Web Page"]

# Jinja
# ----------

# add methods and filters to jinja environment
# jinja = {
# 	"methods": "pibifrappe.utils.jinja_methods",
# 	"filters": "pibifrappe.utils.jinja_filters"
# }
jinja = {
   "filters": [
       "pibifrappe.pibifrappe.jinja.pfp_json_loads",
       "pibifrappe.pibifrappe.jinja.pfp_isodatetime"
   ]
} 

# Installation
# ------------

# before_install = "pibifrappe.install.before_install"
after_install = "pibifrappe.install.after_install"
boot_session = "pibifrappe.pibifrappe.boot.boot_session"

# Uninstallation
# ------------

# before_uninstall = "pibifrappe.uninstall.before_uninstall"
# after_uninstall = "pibifrappe.uninstall.after_uninstall"

# Integration Setup
# ------------------
# To set up dependencies/integrations with other apps
# Name of the app being installed is passed as an argument

# before_app_install = "pibifrappe.utils.before_app_install"
# after_app_install = "pibifrappe.utils.after_app_install"

# Integration Cleanup
# -------------------
# To clean up dependencies/integrations with other apps
# Name of the app being uninstalled is passed as an argument

# before_app_uninstall = "pibifrappe.utils.before_app_uninstall"
# after_app_uninstall = "pibifrappe.utils.after_app_uninstall"

# Desk Notifications
# ------------------
# See frappe.core.notifications.get_notification_config

# notification_config = "pibifrappe.notifications.get_notification_config"

# Permissions
# -----------
# Permissions evaluated in scripted ways

# permission_query_conditions = {
# 	"Event": "frappe.desk.doctype.event.event.get_permission_query_conditions",
# }
#
# has_permission = {
# 	"Event": "frappe.desk.doctype.event.event.has_permission",
# }

# DocType Class
# ---------------
# Override standard doctype classes

# override_doctype_class = {
# 	"ToDo": "custom_app.overrides.CustomToDo"
# }

# Document Events
# ---------------
# Hook on document methods and events

# doc_events = {
# 	"*": {
# 		"on_update": "method",
# 		"on_cancel": "method",
# 		"on_trash": "method"
# 	}
# }

# Scheduled Tasks
# ---------------

# scheduler_events = {
# 	"all": [
# 		"pibifrappe.tasks.all"
# 	],
# 	"daily": [
# 		"pibifrappe.tasks.daily"
# 	],
# 	"hourly": [
# 		"pibifrappe.tasks.hourly"
# 	],
# 	"weekly": [
# 		"pibifrappe.tasks.weekly"
# 	],
# 	"monthly": [
# 		"pibifrappe.tasks.monthly"
# 	],
# }

scheduler_events = {
    "daily": ["pibifrappe.pibifrappe.utils.enqueue_backup_nc_ftp"]
}

# Testing
# -------

# before_tests = "pibifrappe.install.before_tests"

# Overriding Methods
# ------------------------------
#
# override_whitelisted_methods = {
# 	"frappe.desk.doctype.event.event.get_events": "pibifrappe.event.get_events"
# }
#
# each overriding function accepts a `data` argument;
# generated from the base implementation of the doctype dashboard,
# along with any modifications made in other Frappe apps
# override_doctype_dashboards = {
# 	"Task": "pibifrappe.task.get_dashboard_data"
# }

# exempt linked doctypes from being automatically cancelled
#
# auto_cancel_exempted_doctypes = ["Auto Repeat"]

# Ignore links to specified DocTypes when deleting documents
# -----------------------------------------------------------

# ignore_links_on_delete = ["Communication", "ToDo"]

# Request Events
# ----------------
# before_request = ["pibifrappe.utils.before_request"]
# after_request = ["pibifrappe.utils.after_request"]

# Job Events
# ----------
# before_job = ["pibifrappe.utils.before_job"]
# after_job = ["pibifrappe.utils.after_job"]

# User Data Protection
# --------------------

# user_data_fields = [
# 	{
# 		"doctype": "{doctype_1}",
# 		"filter_by": "{filter_by}",
# 		"redact_fields": ["{field_1}", "{field_2}"],
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_2}",
# 		"filter_by": "{filter_by}",
# 		"partial": 1,
# 	},
# 	{
# 		"doctype": "{doctype_3}",
# 		"strict": False,
# 	},
# 	{
# 		"doctype": "{doctype_4}"
# 	}
# ]

# Authentication and authorization
# --------------------------------

# auth_hooks = [
# 	"pibifrappe.auth.validate"
# ]

# Automatically update python controller files with type annotations for this app.
# export_python_type_annotations = True

# default_log_clearing_doctypes = {
# 	"Logging DocType Name": 30  # days to retain logs
# }

fixtures = [
  {
    "dt": "Client Script",
    "filters": [["module", "in", ["pibiFrappe"]]]
  },
  {
    "dt": "Server Script",
    "filters": [["module", "in", ["pibiFrappe"]]]
  },
  {
    "dt": "Notification",
    "filters": [["name", "like", ("pibiFrappe%")]]
  },
  {
    "dt": "Page",
    "filters": [["module", "in", ["pibiFrappe"]]]
  }
]

fixtures2 = [  { "dt": "System Settings" },
  { "dt": "Website Settings" },
  { "dt": "Navbar Settings" },
  { "dt": "Email Domain" },
  { "dt": "Email Template" },
  { "dt": "pibiFrappe Route Type" },
  { "dt": "pibiFrappe CCAA" },
  { "dt": "pibiFrappe Province" },
  { "dt": "pibiFrappe Municipality" },
  { "dt": "pibiFrappe Town" }
]
