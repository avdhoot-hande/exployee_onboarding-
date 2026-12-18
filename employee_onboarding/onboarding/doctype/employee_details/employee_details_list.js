// Copyright (c) 2026, Avdhoot Hande and contributors
// For license information, please see license.txt

frappe.listview_settings["employee_details"] = {
	add_fields: ["emp_detail_status", "hr_verification_status", "has_discrepancies", "employee_photo"],
	get_indicator(doc) {
		if (doc.emp_detail_status === "Submitted") {
			if (doc.hr_verification_status === "Verified") {
				return [__("Submitted & Verified"), "green", "emp_detail_status,=,Submitted"];
			}
			return [__("Submitted"), "blue", "emp_detail_status,=,Submitted"];
		}
		if (doc.emp_detail_status === "Pending") {
			if (doc.has_discrepancies) {
				return [__("Pending (Discrepancy)"), "red", "emp_detail_status,=,Pending"];
			}
			return [__("Pending"), "orange", "emp_detail_status,=,Pending"];
		}
		return [__(doc.emp_detail_status || "Draft"), "gray", ""];
	},
	formatters: {
		hr_verification_status(value) {
			const tone_map = {
				Verified: "green",
				"In Review": "blue",
				"Needs Clarification": "red",
				"Pending Review": "gray",
			};
			const label = value || "Pending Review";
			const color = tone_map[label] || "gray";
			return `<span class="indicator-pill ${color}">${frappe.utils.escape_html(__(label))}</span>`;
		},
	},
};
