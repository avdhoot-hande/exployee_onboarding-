# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

from frappe.model.document import Document


class professional_reference(Document):
	# begin: auto-generated types
	# This code is auto-generated. Do not modify anything in this block.

	from typing import TYPE_CHECKING

	if TYPE_CHECKING:
		from frappe.types import DF

		company: DF.Data
		contact_number: DF.Data
		designation: DF.Data
		email: DF.Data | None
		name: DF.Int | None
		parent: DF.Data
		parentfield: DF.Data
		parenttype: DF.Data
		reference_name: DF.Data
		reporting_relationship: DF.Data | None
	# end: auto-generated types

	_DOCTYPE_NAME = "professional_reference"
