import os
import frappe


def execute():
	"""
	Idempotent patch:
	Ensures the /onboarding Web Page document exists in Frappe Desk UI
	so administrators can view, access, and modify it directly from Web Pages.
	Does not overwrite existing Web Page if user already modified it.
	"""
	if frappe.db.exists("Web Page", "onboarding"):
		return

	app_path = frappe.get_app_path("employee_onboarding")
	html_file = os.path.join(app_path, "www", "onboarding.html")
	if not os.path.exists(html_file):
		return

	with open(html_file, "r", encoding="utf-8") as f:
		html_content = f.read()

	doc = frappe.new_doc("Web Page")
	doc.name = "onboarding"
	doc.title = "Employee Onboarding"
	doc.route = "onboarding"
	doc.content_type = "HTML"
	doc.main_section_html = html_content
	doc.published = 1
	doc.full_width = 1
	doc.show_title = 0
	doc.dynamic_template = 1
	doc.module = "Onboarding"
	doc.insert_style = 1
	doc.css = """
/* Hide standard Frappe website navbar and footer for standalone portal view */
.navbar, header.navbar, .web-footer, footer {
    display: none !important;
}
.webpage-content {
    padding: 0 !important;
    margin: 0 !important;
}
body {
    margin: 0 !important;
    padding: 0 !important;
}
"""
	doc.insert(ignore_permissions=True)
