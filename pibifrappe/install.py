# Copyright (c) 2025, pibiCo and contributors
# For license information, please see license.txt

from pibifrappe.reference_data import load_reference_data


def after_install():
	load_reference_data()
