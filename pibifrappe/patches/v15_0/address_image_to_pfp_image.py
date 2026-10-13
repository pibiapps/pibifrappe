import frappe


def execute():
	"""dad3659 renamed the Address image field to pfp_image: carry the data over and drop the old field."""
	old = frappe.db.get_value("Custom Field", {"dt": "Address", "fieldname": "image"}, ["name", "module"], as_dict=True)
	if not old or (old.module and old.module != "pibiFrappe"):
		return

	if not frappe.db.has_column("Address", "pfp_image"):
		# post_model_sync patches run before the customization sync
		from frappe.modules.utils import sync_customizations

		sync_customizations("pibifrappe")

	if frappe.db.has_column("Address", "image"):
		frappe.db.sql(
			"""update `tabAddress` set pfp_image = image
			where ifnull(image, '') != '' and ifnull(pfp_image, '') = ''"""
		)

	frappe.delete_doc("Custom Field", old.name, ignore_permissions=True, force=True)
	frappe.clear_cache(doctype="Address")
