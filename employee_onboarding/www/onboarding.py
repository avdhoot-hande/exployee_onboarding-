import frappe
from frappe.sessions import get_csrf_token


def get_context(context):
	context.no_cache = 1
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
