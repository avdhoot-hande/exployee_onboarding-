# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import hashlib
import hmac
import json
import re
import secrets
import time
import frappe
from frappe import _


RATE_LIMIT_LUA = """
local current = redis.call('INCR', KEYS[1])
if current == 1 then
    redis.call('EXPIRE', KEYS[1], ARGV[1])
end
return current
"""

DEV_FIXED_OTP = "123456"


def is_development_mode() -> bool:
	"""
	Strict server-side environment check.
	Returns True ONLY if developer_mode is explicitly enabled in server site configuration.
	Never reads from request headers, query strings, cookies, or user inputs.
	Fails closed (False) if configuration is missing, None, or ambiguous.
	"""
	conf = getattr(frappe, "conf", None)
	if not conf:
		return False
	dev_val = conf.get("developer_mode")
	return dev_val == 1 or dev_val is True


def dispatch_sms_otp(phone: str, otp_code: str, language: str = "en") -> bool:
	"""
	Dispatches OTP via external SMS provider (e.g. Twilio, MSG91, Kaleyra).
	In development mode, external network calls are bypassed entirely.
	To integrate a production SMS provider later, configure credentials in
	site_config.json / Employee Onboarding Settings and add the provider API call here.
	"""
	if is_development_mode():
		return True

	# Placeholder for real SMS gateway dispatch:
	# e.g.:
	# sms_settings = frappe.get_single("Employee Onboarding Settings")
	# sms_client.send(to=phone, text=f"Your onboarding OTP is {otp_code}")
	return True


def normalize_phone_number(raw_phone: str) -> str:
	"""
	Sanitizes phone input to a standard 10-digit Indian mobile number.
	Rejects invalid lengths or non-mobile starting digits.
	"""
	cleaned = re.sub(r"[^\d+]", "", str(raw_phone or "").strip())
	if cleaned.startswith("+91"):
		cleaned = cleaned[3:]
	elif cleaned.startswith("91") and len(cleaned) == 12:
		cleaned = cleaned[2:]
	elif cleaned.startswith("0") and len(cleaned) == 11:
		cleaned = cleaned[1:]

	if not re.match(r"^[6-9]\d{9}$", cleaned):
		frappe.throw(
			_("Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9."),
			frappe.ValidationError,
		)
	return cleaned


def compute_otp_hmac(phone: str, otp: str) -> str:
	"""
	Computes a SHA-256 HMAC of the phone and OTP using the server's private secret_key.
	"""
	secret_key = frappe.local.conf.secret_key or frappe.conf.get("secret_key") or "onboarding_secret_fallback"
	secret_bytes = secret_key.encode("utf-8")
	message = f"{phone}:{otp}".encode("utf-8")
	return hmac.new(secret_bytes, message, hashlib.sha256).hexdigest()


def enforce_rate_limit(key: str, max_limit: int = 3, window_seconds: int = 900):
	"""
	Enforces atomic rate limiting in Redis using a Lua script to prevent concurrency races.
	Ensures site-isolation and consistency with frappe.cache key formatting.
	"""
	try:
		full_key = frappe.cache.make_key(key) if hasattr(frappe.cache, "make_key") else key
		raw_client = frappe.cache.client() if callable(getattr(frappe.cache, "client", None)) else getattr(frappe.cache, "_client", frappe.cache)
		if hasattr(raw_client, "eval"):
			count = int(raw_client.eval(RATE_LIMIT_LUA, 1, full_key, window_seconds))
		else:
			count = frappe.cache.incrby(key, 1)
			if count == 1:
				frappe.cache.expire(key, window_seconds)
	except Exception:
		# Fallback to standard atomic counter if eval is unavailable
		count = frappe.cache.incrby(key, 1)
		if count == 1:
			frappe.cache.expire(key, window_seconds)

	if count > max_limit:
		frappe.throw(
			_("Too many attempts. For security, please wait 15 minutes before retrying."),
			frappe.TooManyRequestsError,
		)


def get_client_ip() -> str:
	"""
	Returns client IP using Frappe's trusted proxy configuration.
	Safely checks unbound LocalProxy.
	"""
	if getattr(frappe.local, "request_ip", None):
		return frappe.local.request_ip
	req = getattr(frappe.local, "request", None)
	if req and hasattr(req, "remote_addr") and req.remote_addr:
		return req.remote_addr
	return "127.0.0.1"


@frappe.whitelist(allow_guest=True)
def send_otp(phone: str | int, language: str = "en") -> dict:
	"""
	Generates and registers OTP for mobile verification.
	In development mode: Uses fixed test OTP '123456' without making real SMS gateway calls.
	In production: Generates a cryptographically random 6-digit OTP and dispatches via SMS.
	Zero logging of OTP.
	"""
	frappe.local.flags.ignore_csrf = True
	phone = normalize_phone_number(phone)
	client_ip = get_client_ip()

	# Check lockout
	lockout_key = f"onb_lock:{phone}"
	if frappe.cache.get_value(lockout_key):
		frappe.throw(
			_("Account temporarily locked due to repeated failed attempts. Please try again later."),
			frappe.TooManyRequestsError,
		)

	# Atomic rate limits: 3 per phone, 6 per IP per 15 minutes
	enforce_rate_limit(f"onb_rl:phone:{phone}", max_limit=3, window_seconds=900)
	enforce_rate_limit(f"onb_rl:ip:{client_ip}", max_limit=6, window_seconds=900)

	dev_mode = is_development_mode()
	if dev_mode:
		otp_code = DEV_FIXED_OTP
	else:
		# Cryptographically secure random 6-digit OTP in production
		otp_code = "".join(secrets.choice("0123456789") for _ in range(6))

	otp_hmac = compute_otp_hmac(phone, otp_code)

	# Store in Redis with strict 5-minute (300 sec) expiry
	otp_data = {
		"hmac": otp_hmac,
		"attempts": 0,
		"created_at": int(time.time()),
		"is_dev": bool(dev_mode),
	}
	frappe.cache.set_value(f"onb_otp:{phone}", otp_data, expires_in_sec=300)

	# Dispatch SMS only in production
	if not dev_mode:
		dispatch_sms_otp(phone, otp_code, language)

	if dev_mode:
		return {
			"success": True,
			"is_dev": True,
			"message": _("Development mode: use test OTP 123456. No SMS will be sent."),
			"dev_otp": DEV_FIXED_OTP,
		}
	else:
		return {
			"success": True,
			"is_dev": False,
			"message": _("OTP has been sent to your mobile number."),
		}


@frappe.whitelist(allow_guest=True)
def verify_otp(phone: str | int, otp: str | int, language: str = None) -> dict:
	"""
	Verifies the candidate's OTP using constant-time comparison against the stored HMAC.
	Burns the OTP upon verification or 3 failed attempts, establishing an authenticated session.
	Fails closed: fixed development OTPs are strictly rejected in production mode.
	"""
	frappe.local.flags.ignore_csrf = True
	phone = normalize_phone_number(phone)
	otp = str(otp or "").strip()
	clean_lang = (language or "en").strip().lower() if language else "en"
	if clean_lang not in ("mr", "hi", "en", "gu", "bn"):
		clean_lang = "en"

	lockout_key = f"onb_lock:{phone}"
	if frappe.cache.get_value(lockout_key):
		frappe.throw(
			_("Account is temporarily locked. Please try again after 15 minutes."),
			frappe.TooManyRequestsError,
		)

	cache_key = f"onb_otp:{phone}"
	stored_data = frappe.cache.get_value(cache_key)

	if not stored_data or not isinstance(stored_data, dict):
		frappe.throw(
			_("OTP has expired or was not requested. Please request a new OTP."),
			frappe.AuthenticationError,
		)

	# Production safety guard:
	# If running in production (is_development_mode() is False), reject any OTP record generated in development mode
	dev_mode = is_development_mode()
	if not dev_mode and stored_data.get("is_dev"):
		frappe.cache.delete_value(cache_key)
		frappe.throw(
			_("Development test OTPs are strictly rejected in production mode."),
			frappe.AuthenticationError,
		)

	attempts = stored_data.get("attempts", 0) + 1
	stored_hmac = stored_data.get("hmac", "")
	candidate_hmac = compute_otp_hmac(phone, otp)

	# Constant-time comparison
	if hmac.compare_digest(stored_hmac, candidate_hmac):
		# Burn OTP immediately on success
		frappe.cache.delete_value(cache_key)

		# When registering as new or starting a new login session, purge any previous
		# unsubmitted intake record for this phone number so the candidate starts with a clean slate
		# without stale OCR data, prior documents, or cached profile fields.
		# Never delete submitted applications!
		# Check if an existing unsubmitted draft with an HR-registered candidate name already exists
		existing_with_name = frappe.db.sql(
			"""
			SELECT name FROM `tabemployee_details`
			WHERE phone_no = %s
			  AND emp_detail_status = 'Pending'
			  AND (candidate_name IS NOT NULL AND TRIM(candidate_name) != '')
			ORDER BY creation DESC
			LIMIT 1
			""",
			(phone,),
			as_dict=True,
		)

		if existing_with_name:
			draft_name = existing_with_name[0].name
			if clean_lang:
				frappe.db.set_value("employee_details", draft_name, "selected_language", clean_lang)
		else:
			existing_unsubmitted = frappe.db.sql(
				"""
				SELECT name FROM `tabemployee_details`
				WHERE phone_no = %s
				  AND emp_detail_status = 'Pending'
				  AND (candidate_name IS NULL OR TRIM(candidate_name) = '')
				  AND (_user_tags IS NULL OR _user_tags NOT LIKE '%%submitted%%')
				""",
				(phone,),
				as_dict=True,
			)
			for ed in existing_unsubmitted:
				try:
					frappe.delete_doc("employee_details", ed.name, force=True, ignore_permissions=True)
				except Exception:
					pass

			draft_doc = frappe.get_doc({
				"doctype": "employee_details",
				"naming_series": "EMP-",
				"phone_no": phone,
				"first_name": "Applicant",
				"last_name": "",
				"address": "Pending Address",
				"zip_code": 100000,
				"selected_language": clean_lang,
				"emp_detail_status": "Pending",
			})
			draft_doc.insert(ignore_permissions=True)
			draft_name = draft_doc.name

		# Generate 256-bit cryptographically secure session token
		session_token = secrets.token_urlsafe(32)
		session_data = {
			"phone": phone,
			"draft_name": draft_name,
			"created_at": int(time.time()),
			"expires_at": int(time.time()) + 7200,
		}
		# Store in Redis with strict 2-hour TTL
		frappe.cache.set_value(f"onb_session:{session_token}", session_data, expires_in_sec=7200)

		final_lang = clean_lang or frappe.db.get_value("employee_details", draft_name, "selected_language") or "en"

		return {
			"success": True,
			"message": _("Phone verified successfully."),
			"session_token": session_token,
			"draft_name": draft_name,
			"selected_language": final_lang,
		}

	# Failed attempt handling
	if attempts >= 3:
		# Burn OTP and trigger 15-minute lockout
		frappe.cache.delete_value(cache_key)
		frappe.cache.set_value(lockout_key, 1, expires_in_sec=900)
		frappe.throw(
			_("Maximum verification attempts exceeded. Your number is locked for 15 minutes."),
			frappe.AuthenticationError,
		)
	else:
		stored_data["attempts"] = attempts
		frappe.cache.set_value(cache_key, stored_data, expires_in_sec=300)
		frappe.throw(
			_("Invalid OTP. You have {0} attempt(s) remaining.").format(3 - attempts),
			frappe.AuthenticationError,
		)


def get_authenticated_session(token: str = None) -> dict:
	"""
	Validates the X-Onboarding-Token header or parameter against Redis.
	Returns session context or raises PermissionError.
	"""
	if not token and hasattr(frappe.local, "request") and frappe.local.request:
		token = frappe.local.request.headers.get("X-Onboarding-Token") or frappe.local.request.headers.get("x-onboarding-token")

	if not token and hasattr(frappe.local, "form_dict"):
		token = frappe.local.form_dict.get("session_token") or frappe.local.form_dict.get("token") or frappe.local.form_dict.get("X-Onboarding-Token")

	if not token:
		frappe.throw(_("Missing authentication token."), frappe.PermissionError)

	clean_token = str(token).strip().strip('"').strip("'")
	session_data = frappe.cache.get_value(f"onb_session:{clean_token}")
	if isinstance(session_data, str):
		try:
			session_data = json.loads(session_data)
		except Exception:
			pass
	if not session_data or not isinstance(session_data, dict):
		frappe.throw(_("Invalid or expired onboarding session. Please re-verify your phone."), frappe.PermissionError)

	# Verify underlying draft exists
	draft_name = session_data.get("draft_name")
	if not draft_name or not frappe.db.exists("employee_details", draft_name):
		frappe.throw(_("Onboarding record not found. Please restart verification."), frappe.PermissionError)

	return session_data
