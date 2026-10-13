from pibifrappe.reference_data import load_reference_data


def execute():
	# after_install never loaded this data (frappe.call_method does not exist in v15)
	load_reference_data()
