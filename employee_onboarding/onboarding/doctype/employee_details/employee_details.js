// Copyright (c) 2026, Avdhoot Hande  and contributors
// For license information, please see license.txt

const DOC_META_MAP = {
	aadhaar: { label: "Aadhaar Card", category: "Identity & Address", icon: "🪪", order: 1 },
	pan: { label: "PAN Card", category: "Identity & Address", icon: "💳", order: 2 },
	residenceproofcurrent: {
		label: "Current Residence Proof",
		category: "Identity & Address",
		icon: "🏠",
		order: 3,
	},
	residenceproofpermanent: {
		label: "Permanent Residence Proof",
		category: "Identity & Address",
		icon: "🏡",
		order: 4,
	},
	passportphoto1: {
		label: "Employee Photograph",
		category: "Identity & Address",
		icon: "📸",
		order: 5,
	},
	passportphoto2: {
		label: "Employee Photograph (2)",
		category: "Identity & Address",
		icon: "📸",
		order: 6,
	},
	passportphoto3: {
		label: "Employee Photograph (3)",
		category: "Identity & Address",
		icon: "📸",
		order: 7,
	},
	appointmentletter: {
		label: "Appointment Letter",
		category: "Employment & Education",
		icon: "📑",
		order: 8,
	},
	relievingletter: {
		label: "Relieving Letter",
		category: "Employment & Education",
		icon: "📜",
		order: 9,
	},
	payslip1: {
		label: "Pay Slip — Month 1",
		category: "Employment & Education",
		icon: "🧾",
		order: 10,
	},
	payslip2: {
		label: "Pay Slip — Month 2",
		category: "Employment & Education",
		icon: "🧾",
		order: 11,
	},
	payslip3: {
		label: "Pay Slip — Month 3",
		category: "Employment & Education",
		icon: "🧾",
		order: 12,
	},
	educationcert: {
		label: "Educational Certificate",
		category: "Employment & Education",
		icon: "🎓",
		order: 13,
	},
};

const SKIPPED_EXTRACTED_KEYS = new Set([
	"raw_ocr",
	"normalized_ocr",
	"fields_meta",
	"uncertain_fields",
	"is_uncertain",
	"raw_extracted",
	"address_components",
	"structured_address",
	"file_url",
	"doc_type",
]);

function ensure_desk_styles_loaded() {
	const href = "/assets/employee_onboarding/css/employee_details_desk.css";
	if (!document.querySelector(`link[href*="${href}"]`)) {
		const link = document.createElement("link");
		link.rel = "stylesheet";
		link.href = href;
		document.head.appendChild(link);
	}
}

function esc(val) {
	return frappe.utils.escape_html(val == null ? "" : String(val));
}

function safe_file_url(url) {
	if (!url) return "";
	const raw = String(url).trim();
	try {
		return encodeURI(decodeURI(raw));
	} catch (e) {
		return encodeURI(raw);
	}
}

function is_image_url(url) {
	if (!url) return false;
	const clean = String(url).split("?")[0].toLowerCase();
	return /\.(jpg|jpeg|png|gif|webp|bmp|svg)$/.test(clean);
}

function is_pdf_url(url) {
	if (!url) return false;
	const clean = String(url).split("?")[0].toLowerCase();
	return /\.pdf$/.test(clean);
}

function get_file_name(url) {
	if (!url) return "";
	const parts = String(url).split("/");
	return parts[parts.length - 1] || url;
}

function get_doc_meta(doc_type) {
	const raw = String(doc_type || "").trim();
	const key = raw.toLowerCase();
	if (DOC_META_MAP[key]) {
		return DOC_META_MAP[key];
	}
	if (key.startsWith("educationcert")) {
		const suffix = raw.replace(/^educationcert[_-]?/i, "");
		return {
			label: suffix ? `Educational Certificate (${suffix})` : "Educational Certificate",
			category: "Employment & Education",
			icon: "🎓",
			order: 14,
		};
	}
	if (key.includes("photo")) {
		return { label: raw || "Photograph", category: "Identity & Address", icon: "📸", order: 7 };
	}
	return { label: raw || "Other Document", category: "Other", icon: "📄", order: 50 };
}

function get_display_name(doc) {
	const cand = (doc.candidate_name || "").trim();
	if (cand && !["applicant", "none", "null"].includes(cand.toLowerCase())) {
		return cand;
	}
	const full = (doc.full_name || "").trim();
	if (full) return full;
	const combined = `${doc.first_name || ""} ${doc.last_name || ""}`.trim();
	return combined || doc.name || "Employee";
}

function resolve_employee_photo_url(doc) {
	if (doc.employee_photo) {
		return String(doc.employee_photo).trim();
	}
	const rows = doc.document || [];
	const priority = ["passportphoto1", "passportphoto2", "passportphoto3"];
	for (const target of priority) {
		const match = rows.find(
			(r) => r.doc && String(r.type || "").trim().toLowerCase() === target
		);
		if (match) return String(match.doc).trim();
	}
	const fallback = rows.find(
		(r) => r.doc && String(r.type || "").toLowerCase().includes("photo")
	);
	return fallback ? String(fallback.doc).trim() : "";
}

function status_pill_html(label, tone) {
	return `<span class="emp-desk-pill pill-${tone}">${esc(label)}</span>`;
}

function get_extraction_status_tone(status) {
	if (status === "User Confirmed" || status === "Uploaded") return "green";
	if (status === "Manually Entered" || status === "Extracted") return "blue";
	if (status === "Needs Re-upload") return "red";
	return "orange";
}

function parse_json_safe(raw) {
	if (!raw) return null;
	if (typeof raw === "object") return raw;
	try {
		return JSON.parse(raw);
	} catch (e) {
		return null;
	}
}

function mask_aadhaar_if_needed(frm, doc_type, value) {
	if (!value) return value;
	const isMasked = Boolean(frm.doc.__onload && frm.doc.__onload.is_aadhaar_masked);
	if (!isMasked || String(doc_type || "").trim().toLowerCase() !== "aadhaar") {
		return value;
	}
	const digits = String(value).replace(/\D/g, "");
	if (digits.length === 12) {
		return `XXXX-XXXX-${digits.slice(-4)}`;
	}
	return value;
}

function get_sorted_documents(frm) {
	const rows = (frm.doc.document || []).slice();
	return rows.sort((a, b) => get_doc_meta(a.type).order - get_doc_meta(b.type).order);
}

function open_document_viewer_modal(frm, initial_row_name) {
	const all_docs = get_sorted_documents(frm).filter((d) => Boolean(d.doc));
	if (!all_docs.length) {
		frappe.msgprint(__("No file is attached to this document."));
		return;
	}

	let current_idx = all_docs.findIndex((d) => String(d.name) === String(initial_row_name));
	if (current_idx < 0) current_idx = 0;

	let zoom = 1;
	let rotation = 0;

	const dialog = new frappe.ui.Dialog({
		title: __("Document Viewer"),
		size: "extra-large",
		fields: [{ fieldname: "viewer_html", fieldtype: "HTML" }],
	});

	const render_viewer = () => {
		const row = all_docs[current_idx];
		const meta = get_doc_meta(row.type);
		const file_url = safe_file_url(row.doc);
		const filename = get_file_name(row.doc);
		const is_img = is_image_url(row.doc);
		const is_pdf = is_pdf_url(row.doc);
		const is_verified = row.doc_verify === "verified";
		const can_write = !frm.is_new() && frm.has_perm("write");

		dialog.set_title(`${meta.icon} ${esc(meta.label)} (${current_idx + 1}/${all_docs.length})`);

		const parsed_ext = parse_json_safe(row.extracted_data) || {};
		const ext_rows = [];
		Object.entries(parsed_ext).forEach(([k, v]) => {
			if (SKIPPED_EXTRACTED_KEYS.has(k) || v === null || v === "" || typeof v === "object") {
				return;
			}
			let val_str = String(v);
			if (k === "aadhaar_full" || k === "aadhaar_id") {
				val_str = mask_aadhaar_if_needed(frm, row.type, val_str);
			}
			const nice_key = k.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
			ext_rows.push(
				`<tr><th>${esc(nice_key)}</th><td>${esc(val_str)}</td></tr>`
			);
		});

		const stage_html = is_img
			? `<div class="emp-viewer-canvas">
				<img src="${esc(file_url)}" alt="${esc(meta.label)}" class="emp-viewer-img" id="empViewerImg"
					style="transform: scale(${zoom}) rotate(${rotation}deg);" />
			</div>`
			: is_pdf
			? `<iframe src="${esc(file_url)}" class="emp-viewer-pdf" title="${esc(meta.label)}"></iframe>`
			: `<div class="emp-viewer-canvas" style="color: #e2e8f0; flex-direction: column; gap: 12px;">
				<div style="font-size: 42px;">📄</div>
				<div>${esc(filename)}</div>
				<a href="${esc(file_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm">
					${__("Open File in New Tab")}
				</a>
			</div>`;

		const img_controls = is_img
			? `<div class="btn-group btn-group-xs">
				<button type="button" class="btn btn-default btn-xs" data-viewer-act="zoom-out" title="${__("Zoom Out")}">−</button>
				<button type="button" class="btn btn-default btn-xs" data-viewer-act="zoom-reset">${Math.round(zoom * 100)}%</button>
				<button type="button" class="btn btn-default btn-xs" data-viewer-act="zoom-in" title="${__("Zoom In")}">+</button>
				<button type="button" class="btn btn-default btn-xs" data-viewer-act="rotate" title="${__("Rotate 90°")}">↻ ${__("Rotate")}</button>
			</div>`
			: "";

		const doc_id_display = mask_aadhaar_if_needed(frm, row.type, row.doc_id || "—");

		const html = `
			<div class="emp-viewer-layout">
				<div class="emp-viewer-stage-wrap">
					<div class="emp-viewer-toolbar">
						<div class="btn-group btn-group-xs">
							<button type="button" class="btn btn-default btn-xs" data-viewer-act="prev" ${current_idx === 0 ? "disabled" : ""}>← ${__("Prev")}</button>
							<button type="button" class="btn btn-default btn-xs" data-viewer-act="next" ${current_idx === all_docs.length - 1 ? "disabled" : ""}>${__("Next")} →</button>
						</div>
						${img_controls}
						<div class="btn-group btn-group-xs">
							<a href="${esc(file_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-default btn-xs">${__("Open in Tab")} ↗</a>
							<a href="${esc(file_url)}" download="${esc(filename)}" class="btn btn-default btn-xs">${__("Download")}</a>
						</div>
					</div>
					${stage_html}
				</div>
				<div class="emp-viewer-side">
					<div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 10px;">
						<strong style="font-size: 14px;">${esc(meta.label)}</strong>
						${status_pill_html(is_verified ? __("HR Verified") : __("Not Verified"), is_verified ? "green" : "gray")}
					</div>
					<table class="emp-kv-table">
						<tbody>
							<tr><th>${__("Document ID")}</th><td>${esc(doc_id_display)}</td></tr>
							<tr><th>${__("Extraction")}</th><td>${esc(row.extraction_status || "Pending")}</td></tr>
							<tr><th>${__("Confidence")}</th><td>${row.confidence ? `${Math.round(row.confidence)}%` : "—"}</td></tr>
							<tr><th>${__("File Name")}</th><td style="word-break: break-all;">${esc(filename)}</td></tr>
						</tbody>
					</table>
					${
						ext_rows.length
							? `<div style="margin-top: 14px;">
								<div style="font-size: 12px; font-weight: 700; color: var(--text-muted); text-transform: uppercase;">${__("Extracted Details")}</div>
								<table class="emp-kv-table"><tbody>${ext_rows.join("")}</tbody></table>
							</div>`
							: ""
					}
					${
						can_write
							? `<div style="margin-top: 16px; display: flex; gap: 8px;">
								<button type="button" class="btn btn-sm ${is_verified ? "btn-default" : "btn-primary"} btn-block" data-viewer-act="toggle-verify">
									${is_verified ? __("Mark as Not Verified") : __("✓ Mark Document Verified")}
								</button>
							</div>`
							: ""
					}
				</div>
			</div>
		`;

		const $wrapper = dialog.fields_dict.viewer_html.$wrapper;
		$wrapper.html(html);

		$wrapper.find("[data-viewer-act]").on("click", function () {
			const act = $(this).data("viewer-act");
			if (act === "prev" && current_idx > 0) {
				current_idx -= 1;
				zoom = 1;
				rotation = 0;
				render_viewer();
			} else if (act === "next" && current_idx < all_docs.length - 1) {
				current_idx += 1;
				zoom = 1;
				rotation = 0;
				render_viewer();
			} else if (act === "zoom-in") {
				zoom = Math.min(3, +(zoom + 0.25).toFixed(2));
				render_viewer();
			} else if (act === "zoom-out") {
				zoom = Math.max(0.5, +(zoom - 0.25).toFixed(2));
				render_viewer();
			} else if (act === "zoom-reset") {
				zoom = 1;
				rotation = 0;
				render_viewer();
			} else if (act === "rotate") {
				rotation = (rotation + 90) % 360;
				render_viewer();
			} else if (act === "toggle-verify") {
				const next_state = row.doc_verify === "verified" ? "not verified" : "verified";
				frm.call("toggle_document_verification", {
					row_name: row.name,
					verify_state: next_state,
				}).then((r) => {
					if (r.message?.success) {
						frm.reload_doc().then(() => {
							const refreshed = (frm.doc.document || []).find(
								(d) => String(d.name) === String(row.name)
							);
							if (refreshed) all_docs[current_idx] = refreshed;
							render_viewer();
						});
					}
				});
			}
		});
	};

	dialog.show();
	render_viewer();
}

function open_photo_lightbox(frm, photo_url, display_name) {
	const photo_row = (frm.doc.document || []).find(
		(d) => d.doc && String(d.doc).trim() === String(photo_url).trim()
	);
	if (photo_row) {
		open_document_viewer_modal(frm, photo_row.name);
		return;
	}
	const safe_url = safe_file_url(photo_url);
	const d = new frappe.ui.Dialog({
		title: `${__("Employee Photo")} — ${esc(display_name)}`,
		size: "large",
		fields: [
			{
				fieldname: "photo_preview",
				fieldtype: "HTML",
				options: `<div style="text-align:center; padding: 12px; background: #0f172a; border-radius: 8px;">
					<img src="${esc(safe_url)}" alt="${esc(display_name)}" style="max-width: 100%; max-height: 70vh; border-radius: 6px; object-fit: contain;" />
					<div style="margin-top: 10px;">
						<a href="${esc(safe_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-default btn-xs">${__("Open Original")} ↗</a>
					</div>
				</div>`,
			},
		],
	});
	d.show();
}

function render_employee_photo_card(frm) {
	// Ensure any previously rendered top banner above tabs is removed so form starts directly at tabs
	frm.layout?.page?.find(".emp-desk-hero").remove();

	const field = frm.fields_dict.employee_photo_preview_html;
	if (!field || !field.$wrapper) return;

	const doc = frm.doc;
	const full_name = get_display_name(doc);
	const initials = frappe.get_abbr(full_name) || "EM";
	const photo_url = resolve_employee_photo_url(doc);
	const safe_photo = safe_file_url(photo_url);

	const photo_block = safe_photo
		? `<button type="button" class="emp-desk-photo-frame is-clickable" data-photo-act="view-photo" title="${__("Click to enlarge employee photo")}">
				<img src="${esc(safe_photo)}" alt="${esc(full_name)}" class="emp-desk-photo-img" />
				<span class="emp-desk-photo-overlay">🔍 ${__("View Photo")}</span>
			</button>
			<span class="emp-desk-photo-caption">${__("Employee Photo")}</span>`
		: `<div class="emp-desk-photo-frame">
				<div class="emp-desk-photo-placeholder">
					<div class="emp-desk-photo-initials">${esc(initials)}</div>
					<span style="font-size: 11px;">${__("No Photo")}</span>
				</div>
			</div>
			<span class="emp-desk-photo-caption">${__("Photo Pending")}</span>`;

	field.$wrapper.html(`<div class="emp-desk-photo-card-wrap">${photo_block}</div>`);
	field.$wrapper.find('[data-photo-act="view-photo"]').on("click", () => {
		open_photo_lightbox(frm, photo_url, full_name);
	});
}

function render_documents_gallery(frm) {
	const field = frm.fields_dict.documents_gallery_html;
	if (!field || !field.$wrapper) return;

	const docs = get_sorted_documents(frm);
	if (!docs.length) {
		field.$wrapper.html(`
			<div class="emp-empty-state">
				<div style="font-size: 28px; margin-bottom: 6px;">📂</div>
				<strong>${__("No documents uploaded yet")}</strong>
				<div style="font-size: 12.5px; margin-top: 4px;">${__("Documents submitted by the candidate during onboarding will appear here with direct preview.")}</div>
			</div>
		`);
		return;
	}

	const active_filter = frm._doc_gallery_filter || "all";
	const total = docs.length;
	const with_file = docs.filter((d) => Boolean(d.doc)).length;
	const verified_cnt = docs.filter((d) => d.doc_verify === "verified").length;

	const matches_filter = (d) => {
		if (active_filter === "all") return true;
		const meta = get_doc_meta(d.type);
		if (active_filter === "identity") return meta.category === "Identity & Address";
		if (active_filter === "employment") return meta.category === "Employment & Education";
		if (active_filter === "verified") return d.doc_verify === "verified";
		if (active_filter === "unverified") return d.doc_verify !== "verified";
		return true;
	};

	const filtered = docs.filter(matches_filter);
	const can_write = !frm.is_new() && frm.has_perm("write");

	const filter_btn = (id, label) =>
		`<button type="button" class="emp-filter-btn ${active_filter === id ? "active" : ""}" data-doc-filter="${id}">${esc(label)}</button>`;

	const cards_html = filtered
		.map((row) => {
			const meta = get_doc_meta(row.type);
			const file_url = safe_file_url(row.doc);
			const has_file = Boolean(file_url);
			const is_img = is_image_url(row.doc);
			const is_pdf = is_pdf_url(row.doc);
			const filename = get_file_name(row.doc);
			const is_verified = row.doc_verify === "verified";
			const doc_id_val = mask_aadhaar_if_needed(frm, row.type, row.doc_id);

			let preview_inner = "";
			if (has_file && is_img) {
				preview_inner = `
					<img src="${esc(file_url)}" alt="${esc(meta.label)}" loading="lazy" />
					<span class="emp-doc-preview-badge">🔍 ${__("Click to View")}</span>
				`;
			} else if (has_file && is_pdf) {
				preview_inner = `
					<div class="emp-doc-pdf-box">
						<span class="emp-doc-pdf-icon">📄</span>
						<span class="emp-doc-file-ext">PDF</span>
						<span class="emp-doc-filename" title="${esc(filename)}">${esc(filename)}</span>
					</div>
					<span class="emp-doc-preview-badge">👁 ${__("Preview PDF")}</span>
				`;
			} else if (has_file) {
				preview_inner = `
					<div class="emp-doc-pdf-box">
						<span class="emp-doc-pdf-icon">📎</span>
						<span class="emp-doc-filename" title="${esc(filename)}">${esc(filename)}</span>
					</div>
					<span class="emp-doc-preview-badge">👁 ${__("View File")}</span>
				`;
			} else {
				preview_inner = `
					<div class="emp-doc-empty-box">
						<span style="font-size: 26px;">📭</span>
						<span style="font-size: 12px;">${__("No file attached")}</span>
					</div>
				`;
			}

			const conf_pill = row.confidence
				? status_pill_html(`${Math.round(row.confidence)}% conf`, "gray")
				: "";

			return `
				<div class="emp-doc-card" data-row-name="${esc(row.name)}">
					<div class="emp-doc-preview ${has_file ? "is-clickable" : ""}" ${has_file ? `data-open-doc="${esc(row.name)}"` : ""}>
						${preview_inner}
					</div>
					<div class="emp-doc-body">
						<div class="emp-doc-title-row">
							<div>
								<h5 class="emp-doc-title" ${has_file ? `data-open-doc="${esc(row.name)}"` : ""}>
									${meta.icon} ${esc(meta.label)}
								</h5>
								<div class="emp-doc-cat">${esc(meta.category)}</div>
							</div>
							${status_pill_html(is_verified ? __("✓ Verified") : __("Not Verified"), is_verified ? "green" : "gray")}
						</div>
						${doc_id_val ? `<div class="emp-doc-id-line">${esc(doc_id_val)}</div>` : ""}
						<div class="emp-doc-badges">
							${status_pill_html(row.extraction_status || "Pending", get_extraction_status_tone(row.extraction_status))}
							${conf_pill}
							${row.is_manually_entered ? status_pill_html(__("Manual Entry"), "blue") : ""}
						</div>
						${
							row.failure_reason
								? `<div style="font-size: 11.5px; color: #b91c1c;">⚠ ${esc(row.failure_reason)}</div>`
								: ""
						}
					</div>
					<div class="emp-doc-actions">
						<div class="emp-doc-action-group">
							${
								has_file
									? `<button type="button" class="btn btn-xs btn-primary" data-open-doc="${esc(row.name)}">${__("View")}</button>
									   <a href="${esc(file_url)}" target="_blank" rel="noopener noreferrer" class="btn btn-xs btn-default" title="${__("Open in New Tab")}">↗</a>`
									: `<span style="font-size: 11.5px; color: var(--text-muted);">${__("Pending upload")}</span>`
							}
						</div>
						${
							can_write
								? `<button type="button" class="btn btn-xs ${is_verified ? "btn-default" : "btn-success"}" data-toggle-verify="${esc(row.name)}" data-next-verify="${is_verified ? "not verified" : "verified"}">
									${is_verified ? __("Unverify") : __("✓ Verify")}
								</button>`
								: ""
						}
					</div>
				</div>
			`;
		})
		.join("");

	field.$wrapper.html(`
		<div class="emp-docs-toolbar">
			<div class="emp-docs-filters">
				${filter_btn("all", `${__("All")} (${total})`)}
				${filter_btn("identity", __("Identity & Address"))}
				${filter_btn("employment", __("Employment & Education"))}
				${filter_btn("unverified", `${__("Unverified")} (${total - verified_cnt})`)}
				${filter_btn("verified", `${__("Verified")} (${verified_cnt})`)}
			</div>
			<div class="emp-docs-stats">
				${with_file} ${__("files attached")} &bull; ${verified_cnt}/${total} ${__("HR verified")}
			</div>
		</div>
		${
			filtered.length
				? `<div class="emp-docs-grid">${cards_html}</div>`
				: `<div class="emp-empty-state">${__("No documents match the selected filter.")}</div>`
		}
	`);

	field.$wrapper.find("[data-doc-filter]").on("click", function () {
		frm._doc_gallery_filter = $(this).data("doc-filter");
		render_documents_gallery(frm);
	});

	field.$wrapper.find("[data-open-doc]").on("click", function (e) {
		e.stopPropagation();
		const row_name = $(this).data("open-doc");
		open_document_viewer_modal(frm, row_name);
	});

	field.$wrapper.find("[data-toggle-verify]").on("click", function (e) {
		e.stopPropagation();
		const row_name = $(this).data("toggle-verify");
		const next_verify = $(this).data("next-verify");
		frm.call("toggle_document_verification", {
			row_name: row_name,
			verify_state: next_verify,
		}).then((r) => {
			if (r.message?.success) {
				frappe.show_alert({
					message: next_verify === "verified" ? __("Document verified") : __("Verification removed"),
					indicator: next_verify === "verified" ? "green" : "orange",
				});
				frm.reload_doc();
			}
		});
	});
}

function render_professional_summary(frm) {
	const field = frm.fields_dict.professional_summary_html;
	if (!field || !field.$wrapper) return;

	const docs = get_sorted_documents(frm).filter(
		(d) => get_doc_meta(d.type).category === "Employment & Education"
	);

	const docs_html = docs.length
		? `<div class="emp-mini-doc-list">
			${docs
				.map((d) => {
					const meta = get_doc_meta(d.type);
					const has_file = Boolean(d.doc);
					return `<div class="emp-mini-doc-item" ${has_file ? `data-prof-open="${esc(d.name)}"` : ""}>
						<span>${meta.icon} <strong>${esc(meta.label)}</strong></span>
						<span>${
							has_file
								? `${status_pill_html(__("Click to View"), "blue")}`
								: `${status_pill_html(d.extraction_status || "Pending", "gray")}`
						}</span>
					</div>`;
				})
				.join("")}
		</div>`
		: `<div style="font-size: 12.5px; color: var(--text-muted);">${__("No optional employment letters, pay slips, or educational certificates were uploaded.")}</div>`;

	let refs = (frm.doc.professional_references || []).slice();
	if (!refs.length && frm.doc.references_json) {
		const parsed = parse_json_safe(frm.doc.references_json);
		if (Array.isArray(parsed)) refs = parsed;
	}

	const refs_html = refs.length
		? `<div class="emp-ref-cards">
			${refs
				.map((r) => {
					const name = r.reference_name || r.name || "Reference";
					const company = r.company || r.organization || "";
					const desig = r.designation || r.role || "";
					const phone = r.contact_number || r.phone || r.phone_no || "";
					const email = r.email || "";
					const rel = r.reporting_relationship || r.relationship || "";
					return `<div class="emp-ref-card">
						<div class="emp-ref-name">${esc(name)}</div>
						${desig || company ? `<div style="color: var(--text-muted); margin-top: 2px;">${esc([desig, company].filter(Boolean).join(" • "))}</div>` : ""}
						${rel ? `<div style="font-size: 11.5px; color: var(--text-muted); margin-top: 2px;">${__("Relationship")}: ${esc(rel)}</div>` : ""}
						<div style="margin-top: 6px; display: flex; flex-wrap: wrap; gap: 8px;">
							${phone ? `<a href="tel:${esc(phone)}">📞 ${esc(phone)}</a>` : ""}
							${email ? `<a href="mailto:${esc(email)}">✉️ ${esc(email)}</a>` : ""}
						</div>
					</div>`;
				})
				.join("")}
		</div>`
		: `<div style="font-size: 12.5px; color: var(--text-muted);">${__("No professional references added yet. Use the table below to add references.")}</div>`;

	field.$wrapper.html(`
		<div class="emp-summary-grid">
			<div class="emp-info-card">
				<h5>${__("Employment & Education Documents")}</h5>
				${docs_html}
			</div>
			<div class="emp-info-card">
				<h5>${__("Professional References")} (${refs.length})</h5>
				${refs_html}
			</div>
		</div>
	`);

	field.$wrapper.find("[data-prof-open]").on("click", function () {
		open_document_viewer_modal(frm, $(this).data("prof-open"));
	});
}

function render_hr_checklist_and_discrepancies(frm) {
	const doc = frm.doc;
	const docs = doc.document || [];

	const has_doc_confirmed = (matcher) =>
		docs.some(
			(d) =>
				matcher(String(d.type || "").toLowerCase()) &&
				d.doc &&
				["User Confirmed", "Manually Entered", "Uploaded"].includes(d.extraction_status)
		);

	const has_photo = Boolean(resolve_employee_photo_url(doc));
	const attached_docs = docs.filter((d) => Boolean(d.doc));
	const verified_docs = attached_docs.filter((d) => d.doc_verify === "verified");

	const checks = [
		{
			label: __("Full Name & Date of Birth"),
			ok: Boolean(get_display_name(doc) && doc.date_of_birth),
			status: doc.date_of_birth ? __("Complete") : __("DOB Missing"),
		},
		{
			label: __("Phone & Email Contact"),
			ok: Boolean(doc.phone_no && doc.email_id),
			status: doc.email_id ? __("Complete") : __("Email Missing"),
		},
		{
			label: __("Current Residential Address"),
			ok: Boolean(doc.address && doc.address !== "Pending Address" && doc.zip_code && doc.zip_code !== 100000),
			status: doc.address && doc.address !== "Pending Address" ? __("Provided") : __("Pending"),
		},
		{
			label: __("Aadhaar Card Confirmed"),
			ok: has_doc_confirmed((t) => t === "aadhaar"),
			status: has_doc_confirmed((t) => t === "aadhaar") ? __("Confirmed") : __("Pending"),
		},
		{
			label: __("PAN Card Confirmed"),
			ok: has_doc_confirmed((t) => t === "pan"),
			status: has_doc_confirmed((t) => t === "pan") ? __("Confirmed") : __("Pending"),
		},
		{
			label: __("Employee Photograph"),
			ok: has_photo,
			status: has_photo ? __("Uploaded") : __("Missing"),
		},
		{
			label: __("HR Document Verification"),
			ok: attached_docs.length > 0 && verified_docs.length === attached_docs.length,
			status: `${verified_docs.length}/${attached_docs.length} ${__("Verified")}`,
		},
		{
			label: __("Discrepancy Check"),
			ok: !doc.has_discrepancies,
			err: Boolean(doc.has_discrepancies),
			status: doc.has_discrepancies ? __("Flagged") : __("Clean"),
		},
	];

	const done_count = checks.filter((c) => c.ok).length;
	const pct = Math.round((done_count / checks.length) * 100);

	const checklist_field = frm.fields_dict.hr_checklist_html;
	if (checklist_field && checklist_field.$wrapper) {
		checklist_field.$wrapper.html(`
			<div>
				<div style="display: flex; justify-content: space-between; font-size: 12.5px; font-weight: 600;">
					<span>${__("Onboarding Readiness")}</span>
					<span>${done_count}/${checks.length} (${pct}%)</span>
				</div>
				<div class="emp-checklist-progress">
					<div class="emp-checklist-bar" style="width: ${pct}%;"></div>
				</div>
				<div class="emp-checklist-grid">
					${checks
						.map((c) => {
							const cls = c.ok ? "ok" : c.err ? "err" : "warn";
							const sym = c.ok ? "✓" : c.err ? "!" : "•";
							return `<div class="emp-checklist-item">
								<span class="emp-checklist-dot ${cls}">${sym}</span>
								<span style="flex: 1 1 auto;">${esc(c.label)}</span>
								<span style="font-size: 11.5px; color: var(--text-muted); font-weight: 600;">${esc(c.status)}</span>
							</div>`;
						})
						.join("")}
				</div>
			</div>
		`);
	}

	const disc_field = frm.fields_dict.discrepancy_summary_html;
	if (disc_field && disc_field.$wrapper) {
		const parsed = parse_json_safe(doc.discrepancies_json);
		const items = Array.isArray(parsed)
			? parsed
			: parsed && typeof parsed === "object"
			? Object.entries(parsed).map(([k, v]) => ({ field: k, ...(typeof v === "object" ? v : { detail: v }) }))
			: [];

		if (!doc.has_discrepancies && !items.length) {
			disc_field.$wrapper.html(
				`<div class="emp-desk-pill pill-green" style="margin-top: 6px;">✓ ${__("No discrepancies detected between uploaded documents and candidate responses.")}</div>`
			);
		} else if (items.length) {
			const rows_html = items
				.map((item) => {
					const fld = item.field || item.field_name || item.key || "Field";
					const doc_val = item.document_value ?? item.doc_val ?? "—";
					const cand_val = item.candidate_value ?? item.spoken_value ?? "—";
					const chosen = item.selected || item.chosen || item.resolution || "—";
					const reason = item.reason || item.detail || "—";
					return `<tr>
						<td><strong>${esc(fld)}</strong></td>
						<td>${esc(doc_val)}</td>
						<td>${esc(cand_val)}</td>
						<td>${esc(chosen)}</td>
						<td>${esc(reason)}</td>
					</tr>`;
				})
				.join("");
			disc_field.$wrapper.html(`
				<table class="emp-kv-table" style="margin-top: 10px;">
					<thead>
						<tr>
							<th>${__("Field")}</th>
							<th>${__("Document Value")}</th>
							<th>${__("Candidate Value")}</th>
							<th>${__("Selected")}</th>
							<th>${__("Reason")}</th>
						</tr>
					</thead>
					<tbody>${rows_html}</tbody>
				</table>
			`);
		} else {
			disc_field.$wrapper.html(
				`<div class="emp-desk-pill pill-red" style="margin-top: 6px;">⚠ ${__("Discrepancies flagged — inspect Discrepancy Details JSON below.")}</div>`
			);
		}
	}
}

function toggle_permanent_address_fields(frm) {
	const same = Boolean(frm.doc.same_as_current_address);
	["permanent_address", "permanent_city", "permanent_state", "permanent_zip_code"].forEach((f) => {
		frm.set_df_property(f, "read_only", same ? 1 : 0);
	});
}

function setup_custom_buttons(frm) {
	if (frm.is_new() || !frm.has_perm("write")) return;

	const docs = frm.doc.document || [];
	const has_unverified = docs.some((d) => d.doc && d.doc_verify !== "verified");

	if (has_unverified) {
		frm.add_custom_button(
			__("Verify All Docs"),
			() => {
				frappe.confirm(
					__("Mark all uploaded documents as verified by HR?"),
					() => {
						frm.call("verify_all_documents").then((r) => {
							if (r.message?.success) {
								frappe.show_alert({
									message: __("All uploaded documents marked as verified."),
									indicator: "green",
								});
								frm.reload_doc();
							}
						});
					}
				);
			},
			__("HR Actions")
		);
	}

	if (frm.doc.emp_detail_status === "Pending") {
		frm.add_custom_button(__("Finalize & Submit"), () => {
			frappe.confirm(
				__("Verify all documents and mark this employee onboarding as Submitted?"),
				() => {
					frm.call("finalize_onboarding").then((r) => {
						if (r.message?.success) {
							frappe.show_alert({
								message: __("Employee onboarding finalized and submitted."),
								indicator: "green",
							});
							frm.reload_doc();
						}
					});
				}
			);
		}).addClass("btn-primary");
	} else if (frm.doc.emp_detail_status === "Submitted") {
		frm.add_custom_button(
			__("Reopen to Pending"),
			() => {
				frm.set_value("emp_detail_status", "Pending");
				frm.save();
			},
			__("HR Actions")
		);
	}
}

function render_all_views(frm) {
	ensure_desk_styles_loaded();
	render_employee_photo_card(frm);
	render_documents_gallery(frm);
	render_professional_summary(frm);
	render_hr_checklist_and_discrepancies(frm);
	toggle_permanent_address_fields(frm);
}

frappe.ui.form.on("employee_details", {
	refresh(frm) {
		render_all_views(frm);
		setup_custom_buttons(frm);
	},
	employee_photo(frm) {
		render_employee_photo_card(frm);
	},
	same_as_current_address(frm) {
		toggle_permanent_address_fields(frm);
		if (frm.doc.same_as_current_address) {
			frm.set_value({
				permanent_address: frm.doc.address,
				permanent_city: frm.doc.city,
				permanent_state: frm.doc.state,
				permanent_zip_code: frm.doc.zip_code,
			});
		}
	},
	hr_verification_status(frm) {
		render_hr_checklist_and_discrepancies(frm);
	},
});

frappe.ui.form.on("employees_doc", {
	doc(frm) {
		render_all_views(frm);
	},
	doc_verify(frm) {
		render_all_views(frm);
	},
	extraction_status(frm) {
		render_all_views(frm);
	},
	document_remove(frm) {
		render_all_views(frm);
	},
});

frappe.ui.form.on("professional_reference", {
	professional_references_add(frm) {
		render_professional_summary(frm);
	},
	professional_references_remove(frm) {
		render_professional_summary(frm);
	},
});
