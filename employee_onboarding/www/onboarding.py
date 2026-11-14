import frappe
from frappe.sessions import get_csrf_token


def get_context(context):
	context.no_cache = 1
	frappe.local.no_cache = 1
	if hasattr(frappe.local, "response_headers") and isinstance(frappe.local.response_headers, dict):
		frappe.local.response_headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0, post-check=0, pre-check=0"
		frappe.local.response_headers["Pragma"] = "no-cache"
		frappe.local.response_headers["Expires"] = "0"
	context.title = "Employee Onboarding Portal"
	csrf_token = ""
	try:
		csrf_token = get_csrf_token()
	except Exception:
		csrf_token = getattr(getattr(frappe.local, "session", None), "data", {}).get("csrf_token", "")

	context.csrf_token = csrf_token
	from employee_onboarding.api.auth import is_development_mode
	context.dev_mode = 1 if is_development_mode() else 0
	return context
