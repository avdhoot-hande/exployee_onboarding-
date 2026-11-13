import os
import frappe


def execute():
	"""
	Syncs the /onboarding Web Page document in Desk with the latest
	content of www/onboarding.html.
	"""
	app_path = frappe.get_app_path("employee_onboarding")
	html_file = os.path.join(app_path, "www", "onboarding.html")
	if not os.path.exists(html_file):
		return

	with open(html_file, "r", encoding="utf-8") as f:
		html_content = f.read()

	if frappe.db.exists("Web Page", "onboarding"):
		doc = frappe.get_doc("Web Page", "onboarding")
		doc.route = "onboarding"
		doc.main_section_html = html_content
		doc.published = 1
		doc.save(ignore_permissions=True)
	else:
		if frappe.db.exists("Web Page", "employee-onboarding"):
			frappe.delete_doc("Web Page", "employee-onboarding", force=True)
		doc = frappe.new_doc("Web Page")
		doc.name = "onboarding"
		doc.title = "onboarding"
		doc.route = "onboarding"
		doc.content_type = "HTML"
		doc.main_section_html = html_content
		doc.published = 1
		doc.full_width = 1
		doc.show_title = 0
		doc.dynamic_template = 1
		doc.module = "Onboarding"
		doc.insert(ignore_permissions=True)

	frappe.clear_cache()

