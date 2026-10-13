import json
import os

import frappe

NAME = "pibiFrappe Complex Notification Example"
COMPARED = ("document_type", "event", "channel", "condition", "subject", "message")


def execute():
	"""64b6781 ships the example Notification disabled, but Frappe keeps `enabled` of an
	existing Notification when it re-imports fixtures, so sites that already had it still
	run it. Disable it only while it is still the shipped example (not edited on the site)."""
	if not frappe.db.exists("Notification", NAME):
		return
	path = os.path.join(frappe.get_app_path("pibifrappe"), "fixtures", "notification.json")
	with open(path, encoding="utf-8") as f:
		shipped = next((n for n in json.load(f) if n.get("name") == NAME), None)
	if not shipped:
		return
	current = frappe.db.get_value("Notification", NAME, ["enabled", *COMPARED], as_dict=True)
	if not current.enabled:
		return
	if any((current.get(field) or "") != (shipped.get(field) or "") for field in COMPARED):
		print(f"{NAME} was edited on this site: left enabled")
		return
	frappe.db.set_value("Notification", NAME, "enabled", 0, update_modified=False)
	print(f"{NAME}: disabled (still the shipped example)")
