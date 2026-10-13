import frappe

# Left the fixtures in db81c77; fixtures never delete, so existing sites still had them
NAMES = (
	"pibiFrappe Translation ES",  # API, called the removed get_untranslated_literals/file_to_array
	"pibiFrappe Translation ES 2",  # API, called the removed get_translated_literals
	"pibiFrappe Complex Notification Example",  # disabled example with a personal e-mail address
)


def execute():
	for name in NAMES:
		if frappe.db.get_value("Server Script", name, "module") == "pibiFrappe":
			frappe.delete_doc("Server Script", name, ignore_permissions=True, force=True)
