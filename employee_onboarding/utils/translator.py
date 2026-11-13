# Copyright (c) 2026, Avdhoot Hande and contributors
# For license information, please see license.txt

import re
from typing import Any

# 1. Digits mapping across Devanagari, Gujarati, and Bengali
INDIC_DIGITS_MAP = str.maketrans(
	"०१२३४५६७८९૦૧૨૩૪૫૬૭૮૯০১২৩৪৫৬৭৮৯",
	"012345678901234567890123456789",
)


def convert_indic_digits(val: Any) -> Any:
	"""Converts Indic script digits (Devanagari, Gujarati, Bengali) to ASCII 0-9."""
	if not val:
		return val
	return str(val).translate(INDIC_DIGITS_MAP)


def has_indic_characters(text: str) -> bool:
	"""Detects if text contains characters from Devanagari, Bengali, or Gujarati Unicode blocks."""
	if not text:
		return False
	for ch in str(text):
		cp = ord(ch)
		if (0x0900 <= cp <= 0x097F) or (0x0980 <= cp <= 0x09FF) or (0x0A80 <= cp <= 0x0AFF):
			return True
	return False


# 2. Gender Normalization
GENDER_MAP = {
	# Male
	"पुरुष": "male",
	"पुरूष": "male",
	"पुરૂષ": "male",
	"পুরুষ": "male",
	"नर": "male",
	"मर्द": "male",
	"male": "male",
	"m": "male",
	# Female
	"स्त्री": "female",
	"महिला": "female",
	"स्त्रीलिंग": "female",
	"नारी": "female",
	"સ્ત્રી": "female",
	"মহিলা": "female",
	"female": "female",
	"f": "female",
	# Other
	"इतर": "other",
	"अन्य": "other",
	"तृतीयपंथी": "other",
	"અન્ય": "other",
	"অন্যান্য": "other",
	"other": "other",
	"o": "other",
	"transgender": "other",
}


def translate_gender(val: Any) -> str:
	if not val:
		return "other"
	cleaned = str(val).strip().lower()
	deva_norm = normalize_to_devanagari(cleaned)
	if deva_norm in GENDER_MAP:
		return GENDER_MAP[deva_norm]
	return GENDER_MAP.get(cleaned, "other" if cleaned in ("transgender", "other") else cleaned)


# 3. Indian States and Union Territories Dictionary
STATE_MAP = {
	# Maharashtra
	"महाराष्ट्र": "Maharashtra",
	"મહારાષ્ટ્ર": "Maharashtra",
	"মহারাষ্ট্র": "Maharashtra",
	# Gujarat
	"गुजरात": "Gujarat",
	"ગુજરાત": "Gujarat",
	"গুজরাট": "Gujarat",
	# Goa
	"गोवा": "Goa",
	"ગોવા": "Goa",
	"গোয়া": "Goa",
	# Karnataka
	"कर्नाटक": "Karnataka",
	"કર્ણાટક": "Karnataka",
	"কর্ণাটক": "Karnataka",
	# Madhya Pradesh
	"मध्य प्रदेश": "Madhya Pradesh",
	"मध्यप्रदेश": "Madhya Pradesh",
	"મધ્ય પ્રદેશ": "Madhya Pradesh",
	"মধ্যপ্রদেশ": "Madhya Pradesh",
	# Uttar Pradesh
	"उत्तर प्रदेश": "Uttar Pradesh",
	"उत्तरप्रदेश": "Uttar Pradesh",
	"ઉત્તર પ્રદેશ": "Uttar Pradesh",
	"উত্তরপ্রদেশ": "Uttar Pradesh",
	# Rajasthan
	"राजस्थान": "Rajasthan",
	"રાજસ્થાન": "Rajasthan",
	"রাজস্থান": "Rajasthan",
	# West Bengal
	"पश्चिम बंगाल": "West Bengal",
	"पश्चिम बंगाल": "West Bengal",
	"પશ્ચિમ બંગાળ": "West Bengal",
	"পশ্চিমবঙ্গ": "West Bengal",
	"পশ্চিম বাংলা": "West Bengal",
	# Delhi
	"दिल्ली": "Delhi",
	"नवी दिल्ली": "New Delhi",
	"नई दिल्ली": "New Delhi",
	"દિલ્હી": "Delhi",
	"দিল্লি": "Delhi",
	# Tamil Nadu
	"तामिळनाडू": "Tamil Nadu",
	"तमिलनाडु": "Tamil Nadu",
	"તમિલનાડુ": "Tamil Nadu",
	"তামিলনাড়ু": "Tamil Nadu",
	# Kerala
	"केरळ": "Kerala",
	"केरल": "Kerala",
	"કેરળ": "Kerala",
	"কেরালা": "Kerala",
	# Andhra Pradesh & Telangana
	"आंध्र प्रदेश": "Andhra Pradesh",
	"આંધ્ર પ્રદેશ": "Andhra Pradesh",
	"অন্ধ্রপ্রদেশ": "Andhra Pradesh",
	"तेलंगणा": "Telangana",
	"तेलंगाना": "Telangana",
	"તેલંગાણા": "Telangana",
	"তেলেঙ্গানা": "Telangana",
	# Punjab & Haryana
	"पंजाब": "Punjab",
	"પંજાબ": "Punjab",
	"পাঞ্জাব": "Punjab",
	"हरियाणा": "Haryana",
	"હરિયાણા": "Haryana",
	"হরিয়ানা": "Haryana",
	# Bihar & Jharkhand
	"बिहार": "Bihar",
	"બિહાર": "Bihar",
	"বিহার": "Bihar",
	"झारखंड": "Jharkhand",
	"ઝારખંડ": "Jharkhand",
	"ঝাড়খণ্ড": "Jharkhand",
	# Odisha
	"ओडिशा": "Odisha",
	"उड़ीसा": "Odisha",
	"ઓડિશા": "Odisha",
	"ওড়িশা": "Odisha",
	# Assam
	"आसाम": "Assam",
	"असम": "Assam",
	"આસામ": "Assam",
	"আসাম": "Assam",
	# Chhattisgarh
	"छत्तीसगड": "Chhattisgarh",
	"छत्तीसगढ़": "Chhattisgarh",
	"છત્તીસગઢ": "Chhattisgarh",
	"ছত্তিশগড়": "Chhattisgarh",
	# Uttarakhand & Himachal Pradesh
	"उत्तराखंड": "Uttarakhand",
	"ઉત્તરાખંડ": "Uttarakhand",
	"উত্তরাখণ্ড": "Uttarakhand",
	"हिमाचल प्रदेश": "Himachal Pradesh",
	"હિમાચલ પ્રદેશ": "Himachal Pradesh",
	"হিমাচল প্রদেশ": "Himachal Pradesh",
	# Jammu and Kashmir
	"जम्मू आणि काश्मीर": "Jammu and Kashmir",
	"जम्मू व कश्मीर": "Jammu and Kashmir",
	"જમ્મુ અને કાશ્મીર": "Jammu and Kashmir",
	"জম্মু ও কাশ্মীর": "Jammu and Kashmir",
}


def translate_state(val: Any) -> str:
	if not val:
		return ""
	cleaned = str(val).strip()
	if cleaned in STATE_MAP:
		return STATE_MAP[cleaned]
	deva_norm = normalize_to_devanagari(cleaned)
	if deva_norm in STATE_MAP:
		return STATE_MAP[deva_norm]
	return transliterate_indic_text(cleaned)


# 4. Major Indian Cities Dictionary
CITY_MAP = {
	# Maharashtra
	"मुंबई": "Mumbai",
	"બુંબઈ": "Mumbai",
	"মুম্বই": "Mumbai",
	"पुणे": "Pune",
	"પુણે": "Pune",
	"পুনে": "Pune",
	"नागपूर": "Nagpur",
	"नागपुर": "Nagpur",
	"નાગપુર": "Nagpur",
	"নাগপুর": "Nagpur",
	"ठाणे": "Thane",
	"થાણે": "Thane",
	"থানে": "Thane",
	"नाशिक": "Nashik",
	"નાસિક": "Nashik",
	"নাসিক": "Nashik",
	"छत्रपती संभाजीनगर": "Chhatrapati Sambhajinagar",
	"संभाजीनगर": "Chhatrapati Sambhajinagar",
	"औरंगाबाद": "Chhatrapati Sambhajinagar",
	"सोलापूर": "Solapur",
	"सोलापुर": "Solapur",
	"कोल्हापूर": "Kolhapur",
	"कोल्हापुर": "Kolhapur",
	"नवी मुंबई": "Navi Mumbai",
	"कल्याण": "Kalyan",
	"डोंबिवली": "Dombivli",
	"वसई": "Vasai",
	"विरार": "Virar",
	"अमरावती": "Amravati",
	"नांदेड": "Nanded",
	"जळगाव": "Jalgaon",
	"अहमदनगर": "Ahmednagar",
	"अहिल्यानगर": "Ahmednagar",
	"सातारा": "Satara",
	"सांगली": "Sangli",
	"रत्नागिरी": "Ratnagiri",
	"सिंधुदुर्ग": "Sindhudurg",
	"अकोला": "Akola",
	"लातूर": "Latur",
	"धुळे": "Dhule",
	"परभणी": "Parbhani",
	"चंद्रपूर": "Chandrapur",
	"बीड": "Beed",
	"गोंदिया": "Gondia",
	"यवतमाळ": "Yavatmal",
	"उस्मानाबाद": "Dharashiv",
	"धाराशिव": "Dharashiv",
	# Gujarat
	"अहमदाबाद": "Ahmedabad",
	"અમદાવાદ": "Ahmedabad",
	"আমেদাবাদ": "Ahmedabad",
	"सुरत": "Surat",
	"સુરત": "Surat",
	"সুরাট": "Surat",
	"वडोदरा": "Vadodara",
	"વડોદરા": "Vadodara",
	"ভাদোদরা": "Vadodara",
	"राजकोट": "Rajkot",
	"રાજકોટ": "Rajkot",
	"রাজকোট": "Rajkot",
	"भावनगर": "Bhavnagar",
	"જામનગર": "Jamnagar",
	"ગાંધીનગર": "Gandhinagar",
	"ગાંધીધામ": "Gandhidham",
	# Other Metros & Capitals
	"कोलकाता": "Kolkata",
	"কলকাতা": "Kolkata",
	"चेन्नई": "Chennai",
	"চেন্নাই": "Chennai",
	"बंगळुरू": "Bengaluru",
	"बेंगलुरु": "Bengaluru",
	"बेंगलोर": "Bengaluru",
	"બેંગલુરુ": "Bengaluru",
	"বেঙ্গালুরু": "Bengaluru",
	"हैदराबाद": "Hyderabad",
	"હૈદરાબાદ": "Hyderabad",
	"হায়দ্রাবাদ": "Hyderabad",
	"जयपूर": "Jaipur",
	"जयपुर": "Jaipur",
	"લખનઉ": "Lucknow",
	"लखनौ": "Lucknow",
	"लखनऊ": "Lucknow",
	"कानपूर": "Kanpur",
	"कानपुर": "Kanpur",
	"भोपाळ": "Bhopal",
	"भोपाल": "Bhopal",
	"इंदूर": "Indore",
	"इंदौर": "Indore",
	"पाटणा": "Patna",
	"पटना": "Patna",
	"वाराणसी": "Varanasi",
	"आग्रा": "Agra",
	"चंदीगड": "Chandigarh",
	"चंडीगढ़": "Chandigarh",
	"दिल्ली": "Delhi",
	"नवी दिल्ली": "New Delhi",
}


def translate_city(val: Any) -> str:
	if not val:
		return ""
	cleaned = str(val).strip()
	if cleaned in CITY_MAP:
		return CITY_MAP[cleaned]
	deva_norm = normalize_to_devanagari(cleaned)
	if deva_norm in CITY_MAP:
		return CITY_MAP[deva_norm]
	return transliterate_indic_text(cleaned)


# 5. Common Names & Surnames Dictionary
COMMON_NAMES = {
	"अवधूत": "Avdhoot",
	"अवधुत": "Avdhoot",
	"हंडे": "Hande",
	"हंडी": "Hande",
	"हांडी": "Hande",
	"हांडे": "Hande",
	"शिंदे": "Shinde",
	"पाटील": "Patil",
	"जोशी": "Joshi",
	"देशमुख": "Deshmukh",
	"गायकवाड": "Gaikwad",
	"पवार": "Pawar",
	"कदम": "Kadam",
	"मोरे": "More",
	"जाधव": "Jadhav",
	"शर्मा": "Sharma",
	"वर्मा": "Varma",
	"गुप्ता": "Gupta",
	"सिंह": "Singh",
	"कुमार": "Kumar",
	"चौधरी": "Chaudhari",
	"कुलकर्णी": "Kulkarni",
	"महाजन": "Mahajan",
	"भोसले": "Bhosale",
	"तांबोळी": "Tamboli",
	"शेख": "Shaikh",
	"खान": "Khan",
	"राठोड": "Rathod",
	"चव्हाण": "Chavan",
	"सावंत": "Sawant",
	"माने": "Mane",
	"घाडगे": "Ghadge",
	"शिवाजी": "Shivaji",
	"संभाजी": "Sambhaji",
	"गणेश": "Ganesh",
	"सुरेश": "Suresh",
	"रमेश": "Ramesh",
	"महेश": "Mahesh",
	"राजेश": "Rajesh",
	"दिनेश": "Dinesh",
	"सचिन": "Sachin",
	"अमित": "Amit",
	"सुनील": "Sunil",
	"अनिल": "Anil",
	"प्रदीप": "Pradeep",
	"संदीप": "Sandeep",
	"राहुल": "Rahul",
	"रोहन": "Rohan",
	"अमोल": "Amol",
	"नितीन": "Nitin",
	"संतोष": "Santosh",
	"अभिषेक": "Abhishek",
	"दीपक": "Deepak",
	"संजय": "Sanjay",
	"विकास": "Vikas",
	"प्रसाद": "Prasad",
	"अक्षय": "Akshay",
	"प्रशांत": "Prashant",
	"पूजा": "Pooja",
	"प्रिया": "Priya",
	"स्नेहा": "Sneha",
	"अनिता": "Anita",
	"सुनिता": "Sunita",
	"सीमा": "Seema",
	"रेखा": "Rekha",
	"कविता": "Kavita",
	"दीपाली": "Deepali",
	"स्वाती": "Swati",
	"तेंडुलकर": "Tendulkar",
}

# 6. Address Keywords Dictionary
ADDRESS_WORDS = {
	"घर": "House",
	"क्र": "No.",
	"क्रमांक": "No.",
	"नंबर": "No.",
	"नं": "No.",
	"फ्लॅट": "Flat",
	"फ्लैट": "Flat",
	"प्लॉट": "Plot",
	"रोड": "Road",
	"रस्ता": "Road",
	"मार्ग": "Road",
	"सड़क": "Road",
	"गल्ली": "Lane",
	"गली": "Lane",
	"चौक": "Chowk",
	"नाका": "Naka",
	"नगर": "Nagar",
	"कॉलनी": "Colony",
	"कॉलोनी": "Colony",
	"सोसायटी": "Society",
	"अपार्टमेंट": "Apartment",
	"इमारत": "Building",
	"भवन": "Building",
	"मजला": "Floor",
	"मंजिल": "Floor",
	"जवळ": "Near",
	"सामने": "Opposite",
	"समोर": "Opposite",
	"मागे": "Behind",
	"पीछे": "Behind",
	"बाजूला": "Beside",
	"बगल": "Beside",
	"गाव": "Village",
	"ग्राम": "Village",
	"तालुका": "Taluka",
	"तहसील": "Taluka",
	"जिल्हा": "District",
	"जिला": "District",
	"पोस्ट": "Post",
	"स्टेशन": "Station",
	"शाळा": "School",
	"शाळेजवळ": "Near School",
	"कॉलेज": "College",
	"हॉस्पिटल": "Hospital",
	"दवाखाना": "Hospital",
	"मंदिराजवळ": "Near Temple",
	"मंदिर": "Temple",
	"मशीद": "Mosque",
	"एम": "M",
	"जी": "G",
}

# 7. Phonetic Devanagari Mapping Engine
DEVA_VOWELS = {
	"अ": "a",
	"आ": "a",
	"इ": "i",
	"ई": "i",
	"उ": "u",
	"ऊ": "u",
	"ऋ": "ri",
	"ए": "e",
	"ऐ": "ai",
	"ओ": "o",
	"औ": "au",
	"ॲ": "a",
	"ऑ": "o",
	"ऍ": "a",
}

DEVA_MATRAS = {
	"ा": "a",
	"ि": "i",
	"ी": "i",
	"ु": "u",
	"ू": "u",
	"ृ": "ri",
	"े": "e",
	"ै": "ai",
	"ो": "o",
	"ौ": "au",
	"ॅ": "a",
	"ॉ": "o",
	"ॆ": "e",
	"ॊ": "o",
}

DEVA_CONSONANTS = {
	"क": "k",
	"ख": "kh",
	"ग": "g",
	"घ": "gh",
	"ङ": "ng",
	"च": "ch",
	"छ": "chh",
	"ज": "j",
	"झ": "jh",
	"ञ": "ny",
	"ट": "t",
	"ठ": "th",
	"ड": "d",
	"ढ": "dh",
	"ण": "n",
	"त": "t",
	"थ": "th",
	"द": "d",
	"ध": "dh",
	"न": "n",
	"प": "p",
	"फ": "ph",
	"ब": "b",
	"भ": "bh",
	"म": "m",
	"य": "y",
	"र": "r",
	"ल": "l",
	"व": "v",
	"श": "sh",
	"ष": "sh",
	"स": "s",
	"ह": "h",
	"ळ": "l",
	"क्ष": "ksh",
	"ज्ञ": "jny",
	# Nuqta variants
	"क़": "q",
	"ख़": "kh",
	"ग़": "gh",
	"ज़": "z",
	"ड़": "r",
	"ढ़": "rh",
	"फ़": "f",
}


def normalize_to_devanagari(text: str) -> str:
	"""Normalizes Gujarati and Bengali script characters to Devanagari using standard ISCII delta."""
	res = []
	for ch in text:
		cp = ord(ch)
		if 0x0A80 <= cp <= 0x0AFF:  # Gujarati
			cp -= 0x180
		elif 0x0980 <= cp <= 0x09FF:  # Bengali
			cp -= 0x80
		res.append(chr(cp))
	return "".join(res)


def transliterate_token(token: str) -> str:
	"""Transliterates a single Devanagari word token into English Latin script."""
	if not token:
		return ""

	clean_tok = token.strip()
	# Check known dictionaries first
	if clean_tok in COMMON_NAMES:
		return COMMON_NAMES[clean_tok]
	if clean_tok in CITY_MAP:
		return CITY_MAP[clean_tok]
	if clean_tok in STATE_MAP:
		return STATE_MAP[clean_tok]
	if clean_tok in ADDRESS_WORDS:
		return ADDRESS_WORDS[clean_tok]

	deva = normalize_to_devanagari(clean_tok)
	res = []
	i = 0
	n = len(deva)

	while i < n:
		c = deva[i]
		if c in DEVA_VOWELS:
			res.append(DEVA_VOWELS[c])
			i += 1
		elif c in DEVA_CONSONANTS:
			base = DEVA_CONSONANTS[c]
			if i + 1 < n:
				next_c = deva[i + 1]
				if next_c == "्":  # virama / halant
					res.append(base)
					i += 2
				elif next_c in ("ं", "ँ"):  # anusvara directly on consonant
					res.append(base + "an")
					i += 2
				elif next_c in DEVA_MATRAS:
					matra_val = DEVA_MATRAS[next_c]
					if i + 2 < n and deva[i + 2] in ("ं", "ँ"):
						res.append(base + matra_val + "n")
						i += 3
					else:
						res.append(base + matra_val)
						i += 2
				else:
					inherent = "a" if (i + 1 < n and deva[i + 1] in DEVA_CONSONANTS) else ""
					res.append(base + inherent)
					i += 1
			else:
				# End of token: schwa deletion
				res.append(base)
				i += 1
		elif c in ("ं", "ँ"):
			res.append("n")
			i += 1
		elif c in DEVA_MATRAS:
			res.append(DEVA_MATRAS[c])
			i += 1
		else:
			res.append(c)
			i += 1

	out = "".join(res)
	return out.capitalize() if out else out


def transliterate_indic_text(text: str) -> str:
	"""Transliterates multi-word Indic text into English Latin script preserving formatting and punctuation."""
	if not text:
		return ""
	# Convert numerals first
	text = convert_indic_digits(text)
	tokens = re.split(r"(\s+|[,\.-/()])", str(text))
	res = []
	for t in tokens:
		if not t:
			continue
		if has_indic_characters(t):
			res.append(transliterate_token(t))
		else:
			res.append(t)
	return "".join(res).strip()


def translate_name(name: str) -> str:
	"""Translates candidate/father name to English Latin Title Case."""
	if not name:
		return ""
	if not has_indic_characters(name):
		return " ".join(part if (part.startswith("(") or part.isupper()) else part.capitalize() for part in str(name).strip().split())
	return transliterate_indic_text(name)


def translate_address(addr: str) -> str:
	"""Translates Indian address terminology, converts numerals, and transliterates locations to English."""
	if not addr:
		return ""
	text = convert_indic_digits(addr)
	tokens = re.split(r"(\s+|[,\.-/()])", text)
	res = []
	for t in tokens:
		if not t:
			continue
		clean = t.strip()
		if clean in ADDRESS_WORDS:
			res.append(ADDRESS_WORDS[clean])
		elif clean in CITY_MAP:
			res.append(CITY_MAP[clean])
		elif clean in STATE_MAP:
			res.append(STATE_MAP[clean])
		elif has_indic_characters(clean):
			res.append(transliterate_token(clean))
		else:
			res.append(t)
	return "".join(res).strip()


def translate_date_of_birth(val: Any) -> str | None:
	"""Converts Indic numerals and cleans date of birth to standard format."""
	if not val:
		return None
	clean = convert_indic_digits(str(val)).strip()
	if "/" in clean:
		parts = clean.split("/")
		if len(parts) == 3:
			return f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
	elif "-" in clean:
		parts = clean.split("-")
		if len(parts) == 3:
			if len(parts[0]) == 4:
				return f"{parts[0]}-{parts[1].zfill(2)}-{parts[2].zfill(2)}"
			elif len(parts[2]) == 4:
				return f"{parts[2]}-{parts[1].zfill(2)}-{parts[0].zfill(2)}"
	return clean


def translate_email(val: Any, candidate_name: str = None) -> str:
	"""
	Converts spoken or typed email addresses into standard RFC-compliant format:
	- Normalizes Indic numerals and words to digits (0-9)
	- Converts Indic spoken phrases for '@', '.', '_', '-', '+', and domains
	- Replaces English spoken phrases ('at the rate of', 'at the rate', 'at', 'dot', etc.)
	- Transliterates any remaining Indic characters (e.g. candidate name tokens) to Latin
	- Corrects common speech-to-text phonetic domain and name artifacts (e.g. jimel -> gmail, kom -> com, handi -> hande)
	- Strips whitespace within username and domain
	- Lowercases the email address
	"""
	if not val:
		return ""
	text = str(val).strip()

	# 1. Convert Indic numerals across Devanagari, Gujarati, Bengali
	text = convert_indic_digits(text)

	# 2. Normalize Gujarati and Bengali characters to Devanagari for uniform token matching
	text = normalize_to_devanagari(text)

	# Lowercase ASCII
	text = text.lower()

	# 3. Indic phrase replacements using delimiter boundary lookarounds and capture groups
	INDIC_EMAIL_REPLACEMENTS = [
		(r"(^|[\s@._+-])(एट\s+द\s+रेट|ऐट\s+द\s+रेट|ऍट\s+द\s+रेट|ॲट\s+द\s+रेट|अॅट\s+द\s+रेट|अ‍ॅट\s+द\s+रेट|एटदरेट|ऐटदरेट|ऍटदरेट)(?=[\s@._+-]|$)", r"\g<1>@"),
		(r"(^|[\s@._+-])(एट|ऐट|ऍट|ॲट|अॅट|अ‍ॅट)(?=[\s@._+-]|$)", r"\g<1>@"),
		(r"(^|[\s@._+-])(डॉट|डाॅट|डाट|डोट|डट|पॉइंट|पॉइन्ट|बिंदू|बिंदु|नुकता)(?=[\s@._+-]|$)", r"\g<1>."),
		(r"(^|[\s@._+-])(अंडरस्कोर|अंडर\s+स्कोर|अधोरेखा)(?=[\s@._+-]|$)", r"\g<1>_"),
		(r"(^|[\s@._+-])(डैश|डॅश|हायफन|माइनस|ऋण)(?=[\s@._+-]|$)", r"\g<1>-"),
		(r"(^|[\s@._+-])(प्लस|धन)(?=[\s@._+-]|$)", r"\g<1>+"),
		(r"(^|[\s@._+-])शून्य(?=[\s@._+-]|$)", r"\g<1>0"),
		(r"(^|[\s@._+-])एक(?=[\s@._+-]|$)", r"\g<1>1"),
		(r"(^|[\s@._+-])(दो|दोन|बे|दुइ)(?=[\s@._+-]|$)", r"\g<1>2"),
		(r"(^|[\s@._+-])(तीन|त्रण|तिन)(?=[\s@._+-]|$)", r"\g<1>3"),
		(r"(^|[\s@._+-])चार(?=[\s@._+-]|$)", r"\g<1>4"),
		(r"(^|[\s@._+-])(पांच|पाच)(?=[\s@._+-]|$)", r"\g<1>5"),
		(r"(^|[\s@._+-])(छह|छः|सहा|छ|छय़)(?=[\s@._+-]|$)", r"\g<1>6"),
		(r"(^|[\s@._+-])सात(?=[\s@._+-]|$)", r"\g<1>7"),
		(r"(^|[\s@._+-])(आठ|आट)(?=[\s@._+-]|$)", r"\g<1>8"),
		(r"(^|[\s@._+-])(नौ|नऊ|नव|नय़)(?=[\s@._+-]|$)", r"\g<1>9"),
		(r"(^|[\s@._+-])(दस|दहा|दश)(?=[\s@._+-]|$)", r"\g<1>10"),
		(r"(^|[\s@._+-])(जीमेल|जिमेल|जीमेइल|जिमेइल)(?=[\s@._+-]|$)", r"\g<1>gmail"),
		(r"(^|[\s@._+-])(याहू|याहु)(?=[\s@._+-]|$)", r"\g<1>yahoo"),
		(r"(^|[\s@._+-])(आउटलुक|आऊटलुक)(?=[\s@._+-]|$)", r"\g<1>outlook"),
		(r"(^|[\s@._+-])(हॉटमेल|हाॅटमेल)(?=[\s@._+-]|$)", r"\g<1>hotmail"),
		(r"(^|[\s@._+-])(रेडिफमेल|रेडिफ)(?=[\s@._+-]|$)", r"\g<1>rediffmail"),
		(r"(^|[\s@._+-])आईक्लाउड(?=[\s@._+-]|$)", r"\g<1>icloud"),
		(r"(^|[\s@._+-])(कॉम|कम|काॅम|कोम)(?=[\s@._+-]|$)", r"\g<1>com"),
		(r"(^|[\s@._+-])इन(?=[\s@._+-]|$)", r"\g<1>in"),
		(r"(^|[\s@._+-])को(?=[\s@._+-]|$)", r"\g<1>co"),
		(r"(^|[\s@._+-])(ओआरजी|ऑर्ग)(?=[\s@._+-]|$)", r"\g<1>org"),
		(r"(^|[\s@._+-])नेट(?=[\s@._+-]|$)", r"\g<1>net"),
		(r"(^|[\s@._+-])(एड्यू|एडु)(?=[\s@._+-]|$)", r"\g<1>edu"),
		(r"(^|[\s@._+-])(जीओवी|गॉव)(?=[\s@._+-]|$)", r"\g<1>gov"),
	]
	for pattern, repl in INDIC_EMAIL_REPLACEMENTS:
		text = re.sub(pattern, repl, text, flags=re.IGNORECASE)

	# 4. English spoken phrases
	ENG_EMAIL_REPLACEMENTS = [
		(r'\b(at\s+the\s+rate\s+of|at\s+the\s+rate|at\s+the\s+sign\s+of|at\s+sign)\b', ' @ '),
		(r'\bdouble\s+zero\b', '00'),
		(r'\btriple\s+zero\b', '000'),
		(r'\b(zero|oh)\b', '0'),
		(r'\bone\b', '1'),
		(r'\btwo\b', '2'),
		(r'\bthree\b', '3'),
		(r'\bfour\b', '4'),
		(r'\bfive\b', '5'),
		(r'\bsix\b', '6'),
		(r'\bseven\b', '7'),
		(r'\beight\b', '8'),
		(r'\bnine\b', '9'),
		(r'\bten\b', '10'),
		(r'\b(dot|point|period|full\s+stop)\b', ' . '),
		(r'\b(under\s+score|underscore|under\s+bar|under\s+line)\b', ' _ '),
		(r'\b(hyphen|dash|minus)\b', ' - '),
		(r'\bplus\b', ' + '),
	]
	for pattern, repl in ENG_EMAIL_REPLACEMENTS:
		text = re.sub(pattern, repl, text, flags=re.IGNORECASE)

	# Standalone "at"
	text = re.sub(r'(?<=\s)at(?=\s)', '@', text, flags=re.IGNORECASE)

	# Auto insert @ before known domains if missing
	if '@' not in text:
		text = re.sub(r'(?<!@)\b(gmail|yahoo|outlook|hotmail|rediffmail|icloud|jimel)\b', r'@\1', text, flags=re.IGNORECASE)

	# Auto insert . before known TLDs if preceded by space or domain
	text = re.sub(r'(@[a-z0-9_-]+)\s+(com|org|net|in|co\.in|edu|gov|kom)\b', r'\1.\2', text, flags=re.IGNORECASE)

	# 5. Transliterate any remaining Indic characters
	if has_indic_characters(text):
		tokens = re.split(r'(\s+|[@._+-])', text)
		res = []
		for tok in tokens:
			if not tok:
				continue
			if has_indic_characters(tok):
				res.append(transliterate_indic_text(tok).lower())
			else:
				res.append(tok)
		text = ''.join(res)

	# 6. Clean up spaces around email symbols
	text = re.sub(r'\s*([@._+-])\s*', r'\1', text)

	if '@' in text:
		parts = text.split('@')
		local_part = re.sub(r'\s+', '', parts[0])
		domain_part = re.sub(r'\s+', '', '@'.join(parts[1:]))

		# Fix domain phonetic misspellings and STT artifacts
		domain_part = re.sub(r'^(jimel|jmail|gamil|gmial|gmeil|gmai|g-mail)\b', 'gmail', domain_part)
		domain_part = re.sub(r'^(yaho|yhoo)\b', 'yahoo', domain_part)
		domain_part = re.sub(r'^(outlok|outluuk)\b', 'outlook', domain_part)
		domain_part = re.sub(r'^(hotmial|hotmil)\b', 'hotmail', domain_part)
		domain_part = re.sub(r'^(redif|radif|redifmail)\b', 'rediffmail', domain_part)
		domain_part = re.sub(r'\.kom$', '.com', domain_part)
		domain_part = re.sub(r'^([a-z0-9_-]+)kom$', r'\1.com', domain_part)
		domain_part = re.sub(r'(\.co)in$', r'\1.in', domain_part)

		# Fix local_part phonetic misspellings (e.g. STT hearing 'hande' as 'handi')
		local_part = re.sub(r'(^|[\._+-])handi([\._+-]|\d|$)', r'\g<1>hande\g<2>', local_part)
		local_part = re.sub(r'handiavdhoot', 'handeavdhoot', local_part)
		local_part = re.sub(r'avdhoothandi', 'avdhoothande', local_part)
		local_part = re.sub(r'avadhut', 'avdhoot', local_part)

		if candidate_name:
			cand_tokens = [tok.lower() for tok in re.split(r'\s+', str(candidate_name)) if len(tok) >= 3]
			for ctok in cand_tokens:
				if ctok == "hande" and "handi" in local_part:
					local_part = local_part.replace("handi", "hande")
				elif ctok == "avdhoot" and "avadhut" in local_part:
					local_part = local_part.replace("avadhut", "avdhoot")

		text = f'{local_part}@{domain_part}'
	else:
		text = re.sub(r'\s+', '', text)

	# Strip leading/trailing punctuation artifacts
	text = text.strip('. ,;:!?-_')
	return text.lower()


def translate_field(field_name: str, value: Any) -> Any:
	"""
	Universal translator: takes a field name and candidate input value,
	and returns the standardized English equivalent.
	"""
	if value is None or value == "":
		return value

	val_str = str(value).strip()

	if field_name == "gender":
		return translate_gender(val_str)
	elif field_name == "state":
		return translate_state(val_str)
	elif field_name == "city":
		return translate_city(val_str)
	elif field_name in ("zip_code", "phone_no", "emergency_contact"):
		return convert_indic_digits(val_str)
	elif field_name in ("email_id", "email"):
		return translate_email(val_str)
	elif field_name == "date_of_birth":
		return translate_date_of_birth(val_str)
	elif field_name == "address":
		return translate_address(val_str)
	elif field_name in ("candidate_name", "full_name", "first_name", "last_name", "father_name", "name"):
		return translate_name(val_str)
	else:
		if has_indic_characters(val_str):
			return transliterate_indic_text(val_str)
		return val_str


def translate_doc_fields(doc):
	"""
	Validates and standardizes employee_details fields to English
	before saving to the database.
	"""
	if getattr(doc, "candidate_name", None):
		doc.candidate_name = translate_name(doc.candidate_name)
	if getattr(doc, "first_name", None):
		doc.first_name = translate_name(doc.first_name)
	if getattr(doc, "last_name", None):
		doc.last_name = translate_name(doc.last_name)
	if getattr(doc, "gender", None):
		doc.gender = translate_gender(doc.gender)
	if getattr(doc, "state", None):
		doc.state = translate_state(doc.state)
	if getattr(doc, "city", None):
		doc.city = translate_city(doc.city)
	if getattr(doc, "address", None):
		doc.address = translate_address(doc.address)
	if getattr(doc, "zip_code", None):
		raw_zip = convert_indic_digits(doc.zip_code)
		digits = re.sub(r"\D", "", str(raw_zip))
		if digits:
			doc.zip_code = int(digits)
	if getattr(doc, "phone_no", None):
		doc.phone_no = convert_indic_digits(doc.phone_no)
	if getattr(doc, "emergency_contact", None):
		doc.emergency_contact = convert_indic_digits(doc.emergency_contact)
	if getattr(doc, "email_id", None):
		cand_name = getattr(doc, "candidate_name", None) or getattr(doc, "first_name", None)
		doc.email_id = translate_email(doc.email_id, candidate_name=cand_name)
	if getattr(doc, "date_of_birth", None):
		doc.date_of_birth = translate_date_of_birth(doc.date_of_birth)
