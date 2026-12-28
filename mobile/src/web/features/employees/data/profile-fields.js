/* eslint-disable */
// Copied from hrms-frontenddev/src/features/employees/data/profile-fields.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
/**
 * Employee portal → My Profile → Edit profile: the HR employee form's tabs, sections and fields as the employee sees
 * them. Loaded like the HR edit (GET /employees/{id} + GET /employees/{id}/documents on the employee's own id, see
 * recordFromEmployee) and saved at once with PUT /employees/{id}/form (multipart), where the backend allows an
 * employee only these fields on their own record. Everything except Job & Role can be changed; a few numbers and
 * documents that HR or payroll assign are shown but locked (`readOnly`). Pure data and functions with no imports, so
 * the mobile app copies this file as it is (hrms-mobile scripts/sync-web-logic.js).
 *
 * Field `rule` names the onboarding form's input rule (onboardingInputRules.js: cleanInput / inputProblem).
 */

const options = (...values) => values.map((v) => ({ value: v, label: v }));
export const GENDERS = options("Male", "Female", "Other", "Prefer not to say");
export const MARITAL_STATUSES = [
  { value: "single", label: "Single" },
  { value: "married", label: "Married" },
  { value: "divorced", label: "Divorced" },
  { value: "widowed", label: "Widowed" },
];
export const BLOOD_GROUPS = options("A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-");
export const ACCOUNT_TYPES = [
  { value: "savings", label: "Savings" },
  { value: "current", label: "Current" },
  { value: "salary", label: "Salary" },
];

/**
 * One box. `kind`: text | email | phone | url | date | year | choice | address | note.
 * `required`: cannot be emptied. `sensitive`: an ID number. GET /employees/{id} gives the employee their own in full,
 * so the box is prefilled; from a masked record (`sensitive_masked`, e.g. GET /me/record) the box starts empty and the
 * masked value is shown as a hint, and left empty it stays as it is. `confirmOf`: re-entry of another box, prefilled
 * with the same value, never sent. `wide`: full row.
 */
const f = (key, label, kind = "text", extra = {}) => ({ key, label, kind, ...extra });

export const EDIT_TABS = [
  {
    id: "personal",
    label: "Personal",
    icon: "user",
    sections: [
      {
        title: "Basic Information",
        desc: "Your name, date of birth and identity",
        icon: "user",
        fields: [
          f("first_name", "First Name", "text", { required: true, rule: "firstName" }),
          f("last_name", "Last Name", "text", { required: true, rule: "lastName" }),
          f("date_of_birth", "Date of Birth", "date", { required: true }),
          f("gender", "Gender", "choice", { required: true, options: GENDERS }),
          f("marital_status", "Marital Status", "choice", { options: MARITAL_STATUSES }),
          f("blood_group", "Blood Group", "choice", { options: BLOOD_GROUPS }),
          f("nationality", "Nationality", "text", { rule: "nationality" }),
          f("religion", "Religion (Optional)", "text", { rule: "religion" }),
          f("father_name", "Father's Name (Optional)", "text", { rule: "fatherName", max: 100 }),
          f("mother_name", "Mother's Name (Optional)", "text", { rule: "motherName", max: 100 }),
          f("spouse_name", "Spouse's Name (Optional)", "text", { rule: "spouseName", max: 100 }),
          f("place_of_birth", "Place of Birth (Optional)", "text", {
            rule: "placeOfBirth",
            max: 100,
          }),
          f("identification_mark", "Mark of Identification (Optional)", "text", {
            max: 200,
            wide: true,
          }),
        ],
      },
      {
        title: "Contact",
        desc: "How the company reaches you",
        icon: "phone",
        fields: [
          f("personal_email", "Personal Email", "email", { required: true, rule: "personalEmail" }),
          f("work_email", "Work Email", "email", { readOnly: true }),
          f("phone", "Mobile Number", "phone", { required: true, rule: "phone" }),
          f("whatsapp_number", "WhatsApp Number", "phone", { rule: "whatsapp" }),
          f("emergency_contact_name", "Emergency Contact Name", "text", { rule: "emergencyName" }),
          f("emergency_contact_phone", "Emergency Contact Number", "phone", {
            rule: "emergencyPhone",
          }),
          f("emergency_contact_relationship", "Emergency Contact Relationship", "text", {
            rule: "emergencyRelation",
            max: 50,
          }),
        ],
      },
      {
        title: "Address",
        desc: "Where you live",
        icon: "home",
        fields: [
          f("current_address", "Current Address", "address", { wide: true }),
          f("permanent_address", "Permanent Address", "address", {
            wide: true,
            sameAs: { key: "current_address", label: "Same as current address" },
          }),
        ],
      },
      {
        title: "Social Profiles",
        desc: "Optional links",
        icon: "link",
        fields: [
          f("linkedin_url", "LinkedIn", "url"),
          f("github_url", "GitHub", "url"),
          f("twitter_url", "X / Twitter", "url"),
          f("website_url", "Personal Website", "url"),
        ],
      },
    ],
  },
  {
    id: "previous",
    label: "Previous Employment",
    icon: "briefcase",
    previous: true, // the previous-employment blocks come first
    education: true, // then the education rows, view only (educationRows): HR keeps them
  },
  {
    id: "legal",
    label: "Legal & Documents",
    icon: "file",
    sections: [
      {
        title: "Government IDs",
        desc: "Identity and statutory numbers",
        icon: "id",
        fields: [
          f("aadhaar_number", "Aadhar Number", "text", {
            sensitive: true,
            rule: "aadhaar",
            numeric: true,
          }),
          f("pan_number", "PAN Number", "text", { sensitive: true, rule: "pan", upper: true }),
          f("driving_license_number", "Driving License No.", "text", {
            rule: "drivingLicence",
            upper: true,
          }),
          f("passport_number", "Passport No.", "text", {
            sensitive: true,
            rule: "passport",
            upper: true,
          }),
          f("uan_number", "UAN (12 digits)", "text", { rule: "uan", numeric: true }),
          f("esic_number", "ESI No. (10 digits)", "text", { rule: "esiNo", numeric: true }),
          f("pf_member_id", "PF member ID", "text", { readOnly: true }),
        ],
      },
      {
        title: "Nomination, Pension & Service Record",
        desc: "Nominee and family; the rest is kept by HR",
        icon: "shield",
        fields: [
          f("nominee_name", "Nominee Name (Optional)", "text", { rule: "nominee", max: 100 }),
          f("pension_scheme", "Pension Scheme", "text", { readOnly: true }),
          f("service_book_number", "Service Book No.", "text", { readOnly: true }),
          f("biometric_code", "Biometric Code", "text", { readOnly: true }),
          f("family_details", "Family Details (Optional)", "note", { max: 500, wide: true }),
        ],
      },
    ],
    docs: [
      "aadhaar_card",
      "pan_card",
      "driving_license",
      "passport",
      "resume",
      "educational_certificate",
      "address_proof",
      "photo",
      "e_signature",
      "offer_letter",
      "appointment_letter",
    ],
  },
  {
    id: "bank",
    label: "Bank Details",
    icon: "bank",
    sections: [
      {
        title: "Salary Account",
        desc: "Where your salary is paid",
        icon: "bank",
        fields: [
          f("bank_account_holder_name", "Account Holder Name", "text", { rule: "bankHolder" }),
          f("bank_name", "Bank Name", "text", { rule: "bankName" }),
          f("bank_account_number", "Account Number", "text", {
            sensitive: true,
            rule: "accountNo",
            numeric: true,
          }),
          f("bank_account_number_confirm", "Re-enter Account Number", "text", {
            confirmOf: "bank_account_number",
            rule: "accountNo2",
            numeric: true,
          }),
          f("ifsc_code", "IFSC Code", "text", { rule: "ifsc", upper: true }),
          f("bank_branch", "Branch", "text", { rule: "bankBranch" }),
          f("bank_account_type", "Account Type", "choice", { options: ACCOUNT_TYPES }),
          f("payment_mode", "Payment Mode", "text", { readOnly: true }),
        ],
      },
    ],
    docs: ["passbook"],
  },
  { id: "job", label: "Job & Role", icon: "building", readOnly: true },
];

export const EDIT_FIELDS = EDIT_TABS.flatMap((t) => (t.sections ?? []).flatMap((s) => s.fields));
const FIELD = Object.fromEntries(EDIT_FIELDS.map((x) => [x.key, x]));

/** Documents. `image`: jpg / png / webp up to 2 MB (else pdf / jpg / png up to 5 MB). `readOnly`: issued by HR. */
export const EDIT_DOCS = {
  aadhaar_card: { label: "Aadhar Card" },
  pan_card: { label: "PAN Card" },
  driving_license: { label: "Driving License" },
  passport: { label: "Passport" },
  resume: { label: "Resume / CV" },
  educational_certificate: { label: "Educational Certificates" },
  address_proof: { label: "Address Proof" },
  photo: { label: "Passport Photo", image: true },
  e_signature: { label: "E-Signature", image: true },
  offer_letter: { label: "Offer Letter (Signed)", readOnly: true },
  appointment_letter: { label: "Appointment Letter", readOnly: true },
  passbook: { label: "Cancelled Cheque / Passbook First Page" },
};
export const PREV_DOCS = [
  ["relieving_letter", "Relieving Letter"],
  ["experience_letter", "Experience / Service Letter"],
  ["payslip_1", "Payslip — Last Month"],
  ["payslip_2", "Payslip — 2 Months Ago"],
  ["payslip_3", "Payslip — 3 Months Ago"],
  ["form16", "Form 16 (Optional)"],
];
export const PREV_FIELDS = [
  f("company", "Company Name", "text", { required: true }),
  f("role", "Designation", "text", { required: true }),
  f("from", "From", "date"),
  f("to", "To", "date"),
  f("ctc", "CTC (Annual)", "amount"),
  f("reason", "Reason for Leaving", "text"),
];

const DOC_TYPES = ["pdf", "jpg", "jpeg", "png"];
const IMAGE_TYPES = ["jpg", "jpeg", "png", "webp"];
/** File types the picker offers for a document. */
export const acceptOf = (docKey) => (EDIT_DOCS[docKey]?.image ? IMAGE_TYPES : DOC_TYPES);
/** Hint under an empty upload box. */
export const uploadHint = (docKey) =>
  EDIT_DOCS[docKey]?.image ? "JPG, PNG, WebP · max 2 MB" : "PDF, JPG, PNG · max 5 MB";

/** Why a picked file cannot be sent ("" when fine). `docKey` may be a prevN_ document too. */
export function fileProblem(docKey, name, size) {
  const image = EDIT_DOCS[docKey]?.image;
  const ext = String(name ?? "")
    .split(".")
    .pop()
    .toLowerCase();
  if (!(image ? IMAGE_TYPES : DOC_TYPES).includes(ext))
    return image ? "Use a JPG, PNG or WebP image" : "Use a PDF, JPG or PNG file";
  if (size > (image ? 2 : 5) * 1024 * 1024)
    return `The file must be ${image ? 2 : 5} MB or smaller`;
  return "";
}

/** The file already on record for a document, as { file_name, view_url }, or null. */
export function existingDoc(record, docKey) {
  const r = record ?? {};
  if (docKey === "photo")
    return r.profile_photo_url
      ? { file_name: "Profile photo", view_url: r.profile_photo_url }
      : null;
  if (docKey === "e_signature")
    return r.e_signature_url ? { file_name: "E-signature", view_url: r.e_signature_url } : null;
  const doc = (r.documents ?? []).find((d) => d.document_type === docKey);
  return doc ? { file_name: doc.file_name, view_url: doc.view_url } : null;
}

const optionValue = (opts, v) =>
  opts.find((o) => o.value.toLowerCase() === String(v).toLowerCase())?.value ?? String(v);

/**
 * The Edit profile record from GET /employees/{id} and GET /employees/{id}/documents, in the shape the form reads
 * (that of GET /me/record): documents as a list with view links, each previous job's documents by type, and the
 * job's people and shift as objects for the read-only Job & Role tab.
 */
export function recordFromEmployee(detail, documents) {
  const d = detail ?? {};
  const docs = Array.isArray(documents) ? documents : (documents?.documents ?? d.documents ?? []);
  const named = (obj, name) => obj ?? (name ? { name } : null);
  return {
    ...d,
    documents: docs,
    role_name: d.role_name ?? d.role,
    reporting_manager: named(d.reporting_manager, d.manager_name),
    hr_partner: named(d.hr_partner, d.hr_partner_name),
    shift: named(d.shift, d.shift_name),
    previous_employments: (d.previous_employments ?? []).map((p) => ({
      ...p,
      documents: Array.isArray(p.documents)
        ? Object.fromEntries(p.documents.map((doc) => [doc.document_type, doc]))
        : (p.documents ?? {}),
    })),
  };
}

/** Form values from the record: every box as a string, "" when empty (or masked, for a masked record). */
export function editValues(record) {
  const r = record ?? {};
  const masked = r.sensitive_masked !== false;
  return Object.fromEntries(
    EDIT_FIELDS.map((x) => {
      const v = r[x.confirmOf ?? x.key];
      if ((x.sensitive || x.confirmOf) && masked) return [x.key, ""];
      if (v === null || v === undefined) return [x.key, ""];
      if (x.options) return [x.key, optionValue(x.options, v)];
      return [x.key, x.kind === "date" ? String(v).slice(0, 10) : String(v)];
    }),
  );
}

/** The masked value on record ("XXXXXX234F") shown as the hint of a sensitive box; none when it came in full. */
export const maskedHint = (record, key) =>
  record?.sensitive_masked !== false && record?.[key] ? String(record[key]) : "";

/** Text fields that changed, as the PATCH sends them: an emptied optional field is sent as "null". */
export function editChanges(before, after) {
  const body = {};
  EDIT_FIELDS.forEach((x) => {
    if (x.readOnly || x.confirmOf) return;
    const was = String(before?.[x.key] ?? "").trim();
    const now = String(after?.[x.key] ?? "").trim();
    if (was === now) return;
    if (now === "") {
      if (!x.sensitive) body[x.key] = "null";
    } else body[x.key] = now;
  });
  return body;
}

const REQUIRED = "This field is required";

/**
 * ID and bank numbers as the HR Add / Edit Employee form checks them on save (EmployeesView create()): the value
 * without spaces must match. Like there, only a changed number is checked, except the IFSC, which always is.
 */
const ID_FORMATS = {
  aadhaar_number: [/^\d{12}$/, "Must be 12 digits"],
  pan_number: [/^[A-Z]{5}\d{4}[A-Z]$/, "Must be in the format ABCDE1234F"],
  uan_number: [/^\d{12}$/, "Must be 12 digits"],
  esic_number: [/^\d{10}$/, "Must be 10 digits"],
  bank_account_number: [/^\d{9,18}$/, "Must be 9 to 18 digits"],
  ifsc_code: [/^[A-Z]{4}0[A-Z0-9]{6}$/, "Must look like HDFC0001234"],
};

/**
 * The date of birth as the HR form checks it (validateHireInput): a real date before the date of joining, at least
 * 18 years before it. Without a joining date on record, today stands in for it.
 */
function birthProblem(dob, joined) {
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(+birth)) return "Enter a valid date";
  const joinDay = joined ? new Date(`${String(joined).slice(0, 10)}T00:00:00`) : null;
  const ref = joinDay && !Number.isNaN(+joinDay) ? joinDay : null;
  const until = ref ?? new Date();
  if (birth >= until) return ref ? "Must be before the date of joining" : "Must be in the past";
  if ((+until - +birth) / (365.25 * 86_400_000) < 18)
    return ref
      ? "Must be at least 18 years old on the date of joining"
      : "Must be at least 18 years old";
  return "";
}

/**
 * The bank behind an IFSC: its first four letters are the bank's code. Only well-known codes are listed (banks merged
 * into another are left out, their old codes are retired); a code not listed here is not judged. The first name is
 * the one shown; the others are how people write it.
 */
const IFSC_BANKS = {
  SBIN: ["State Bank of India", "SBI"],
  HDFC: ["HDFC Bank", "HDFC"],
  ICIC: ["ICICI Bank", "ICICI"],
  UTIB: ["Axis Bank", "Axis", "UTI Bank"],
  KKBK: ["Kotak Mahindra Bank", "Kotak"],
  PUNB: ["Punjab National Bank", "PNB"],
  BARB: ["Bank of Baroda", "BOB", "Baroda"],
  CNRB: ["Canara Bank", "Canara"],
  UBIN: ["Union Bank of India", "Union Bank", "UBI"],
  BKID: ["Bank of India", "BOI"],
  IOBA: ["Indian Overseas Bank", "Indian Overseas", "IOB"],
  IDIB: ["Indian Bank"],
  UCBA: ["UCO Bank", "UCO"],
  CBIN: ["Central Bank of India", "Central Bank", "CBI"],
  MAHB: ["Bank of Maharashtra", "BOM"],
  PSIB: ["Punjab & Sind Bank", "Punjab and Sind", "Punjab Sind"],
  IBKL: ["IDBI Bank", "IDBI"],
  YESB: ["Yes Bank", "Yes"],
  INDB: ["IndusInd Bank", "IndusInd"],
  IDFB: ["IDFC First Bank", "IDFC First", "IDFC"],
  FDRL: ["Federal Bank", "Federal"],
  KARB: ["Karnataka Bank"],
  KVBL: ["Karur Vysya Bank", "Karur Vysya", "KVB"],
  SIBL: ["South Indian Bank", "South Indian", "SIB"],
  CIUB: ["City Union Bank", "City Union", "CUB"],
  TMBL: ["Tamilnad Mercantile Bank", "Tamilnad Mercantile", "TMB"],
  DCBL: ["DCB Bank", "DCB"],
  RATN: ["RBL Bank", "RBL", "Ratnakar"],
  JAKA: ["Jammu & Kashmir Bank", "Jammu and Kashmir", "J&K Bank", "JK Bank"],
  DLXB: ["Dhanlaxmi Bank", "Dhanlaxmi"],
  CSBK: ["CSB Bank", "CSB", "Catholic Syrian"],
  BDBL: ["Bandhan Bank", "Bandhan"],
  AUBL: ["AU Small Finance Bank", "AU Small Finance", "AU"],
  ESFB: ["Equitas Small Finance Bank", "Equitas"],
  UJVN: ["Ujjivan Small Finance Bank", "Ujjivan"],
  JSFB: ["Jana Small Finance Bank", "Jana"],
  UTKS: ["Utkarsh Small Finance Bank", "Utkarsh"],
  SURY: ["Suryoday Small Finance Bank", "Suryoday"],
  SCBL: ["Standard Chartered Bank", "Standard Chartered"],
  HSBC: ["HSBC Bank", "HSBC"],
  CITI: ["Citibank", "Citi"],
  DBSS: ["DBS Bank", "DBS"],
  DEUT: ["Deutsche Bank", "Deutsche"],
  AIRP: ["Airtel Payments Bank", "Airtel Payments", "Airtel"],
  PYTM: ["Paytm Payments Bank", "Paytm Payments", "Paytm"],
  IPOS: ["India Post Payments Bank", "India Post Payments", "IPPB"],
  FINO: ["Fino Payments Bank", "Fino"],
};

/** A bank name reduced to its telling words: "The HDFC Bank Ltd." → "hdfc", "Punjab & Sind Bank" → "punjab sind". */
const bankWords = (v) =>
  String(v ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(" ")
    .filter((w) => w && !["the", "bank", "ltd", "limited", "of", "and", "co"].includes(w))
    .join(" ");

const BANK_ALIASES = Object.entries(IFSC_BANKS).flatMap(([code, names]) =>
  names.map((n) => [code, bankWords(n)]),
);

/**
 * The listed bank a typed name refers to, or null. A name may go on after the bank ("HDFC Bank Kendrapara"); the
 * longest match wins, so "Indian Overseas Bank" is not read as "Indian Bank", nor "State Bank of India" as "Bank of India".
 */
function bankOfName(name) {
  const words = bankWords(name);
  let best = null;
  BANK_ALIASES.forEach(([code, alias]) => {
    if (
      alias &&
      (words === alias || words.startsWith(`${alias} `)) &&
      alias.length > (best?.[1].length ?? 0)
    )
      best = [code, alias];
  });
  return best?.[0] ?? null;
}

/** When the bank name names another bank than the IFSC's, the two messages for them; null when they agree. */
function bankMismatch(bankName, ifsc) {
  const code = String(ifsc ?? "")
    .trim()
    .slice(0, 4)
    .toUpperCase();
  const ifscBank = IFSC_BANKS[code];
  const named = bankOfName(bankName);
  if (!ifscBank || !named || named === code) return null;
  return {
    bank_name: `Does not match the IFSC code: ${code} is ${ifscBank[0]}`,
    ifsc_code: `Belongs to ${ifscBank[0]}, not ${IFSC_BANKS[named][0]}`,
  };
}

/** With an account number, the server needs these too ("… is required when bank_account_number is provided"). */
const BANK_REQUIRED = ["bank_account_holder_name", "bank_name", "ifsc_code"];

/**
 * Problems found before sending, as { key: message }, with the HR Add / Edit Employee form's rules on save:
 * - the required boxes (first and last name, date of birth, gender, personal email, mobile) on every save, so an older
 *   record missing one gets it now;
 * - the re-entered account number must match;
 * - the date of birth against the joining date on `record` (before it, 18 or older);
 * - Aadhaar, PAN, UAN, ESIC, account number and IFSC formats;
 * - with an account number: account holder, bank name and IFSC (the server's rule), and a bank name that does not
 *   name another bank than the IFSC's (SBIN… with "HDFC Bank");
 * - the onboarding form's typing rules (`check(rule, value)` → message or "") for changed values.
 */
export function editProblems(before, after, check = () => "", record = null) {
  const out = {};
  EDIT_FIELDS.forEach((x) => {
    if (x.readOnly) return;
    const now = String(after?.[x.key] ?? "").trim();
    const was = String(before?.[x.key] ?? "").trim();
    if (x.confirmOf) {
      const main = String(after?.[x.confirmOf] ?? "").trim();
      if (main && now !== main)
        out[x.key] = now ? "Account numbers do not match" : "Enter the account number again";
      return;
    }
    if (!now) {
      if (x.required) out[x.key] = REQUIRED;
      return;
    }
    if (x.key === "date_of_birth") {
      const problem = birthProblem(now, record?.date_of_joining);
      if (problem) out[x.key] = problem;
      return;
    }
    const id = ID_FORMATS[x.key];
    if (id && (now !== was || x.key === "ifsc_code")) {
      if (!id[0].test(now.replace(/\s+/g, "").toUpperCase())) out[x.key] = id[1];
      return;
    }
    if (now === was) return;
    const problem = x.rule ? check(x.rule, now) : "";
    if (problem) out[x.key] = problem;
  });
  const filled = (key) => String(after?.[key] ?? "").trim();
  if (filled("bank_account_number"))
    BANK_REQUIRED.forEach((key) => {
      if (!filled(key) && !out[key]) out[key] = REQUIRED;
    });
  if (!out.bank_name && !out.ifsc_code && filled("bank_name") && filled("ifsc_code"))
    Object.assign(out, bankMismatch(filled("bank_name"), filled("ifsc_code")));
  return out;
}

/** "Previous job 2 · Company Name" for a prevN_ key, the field's label otherwise. */
function problemLabel(key) {
  const m = /^prev(\d+)_(\w+)$/.exec(key);
  if (!m) return labelOf(key);
  return `Previous job ${m[1]} · ${PREV_FIELDS.find((x) => x.key === m[2])?.label ?? m[2]}`;
}

/** The footer line for problems found on save, worded like the HR form: required boxes first, by name. */
export function problemSummary(found) {
  const keys = Object.keys(found ?? {}).filter((k) => found[k]);
  const missing = keys.filter((k) => found[k] === REQUIRED).map(problemLabel);
  if (missing.length) return `Complete the required fields: ${missing.join(", ")}`;
  if (/^Does not match the IFSC/.test(found.bank_name ?? ""))
    return `Bank name ${found.bank_name.charAt(0).toLowerCase()}${found.bank_name.slice(1)}.`;
  return `Check the highlighted field${keys.length > 1 ? "s" : ""}.`;
}

/** Previous-job From / To are full days from 1950 up to yesterday, as in the HR form (onboardingInputRules.js
 *  FIRST_JOB_DATE / lastJobDate, kept here too because this file has no imports) and the backend. */
const FIRST_JOB_DAY = "1950-01-01";
const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const lastJobDay = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return isoDay(d);
};
/** A YYYY-MM-DD day that exists (not 2024-02-30). */
const realDay = (v) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split("-").map(Number);
  return isoDay(new Date(y, m - 1, d)) === v;
};
/** An older record holds a month only (YYYY-MM): its first day for From, its last day (not past yesterday) for To,
 *  as the HR form shows it. */
function jobDay(value, end) {
  const v = String(value ?? "").slice(0, 10);
  if (!/^\d{4}-\d{2}$/.test(v)) return v;
  if (!end) return `${v}-01`;
  const [y, m] = v.split("-").map(Number);
  const last = isoDay(new Date(y, m, 0));
  return last > lastJobDay() ? lastJobDay() : last;
}

/** Previous-employment blocks from the record. `uid` keys a block on screen; `id` is the saved entry. */
export function prevBlocksOf(record) {
  return (record?.previous_employments ?? []).map((p, i) => {
    const amount = Number(String(p.ctc ?? "").replace(/,/g, ""));
    return {
      uid: p.id ?? `saved-${i}`,
      id: p.id ?? null,
      company: p.company ?? p.company_name ?? "",
      role: p.role ?? p.designation ?? "",
      from: jobDay(p.from_month ?? p.from_date, false),
      to: jobDay(p.to_month ?? p.to_date, true),
      ctc:
        p.ctc == null || p.ctc === ""
          ? ""
          : Number.isFinite(amount)
            ? String(amount)
            : String(p.ctc),
      reason: p.reason_for_leaving ?? "",
      docs: Object.fromEntries(Object.entries(p.documents ?? {}).filter(([, d]) => d)),
    };
  });
}

let nextUid = 0;
export const newPrevBlock = () => ({
  uid: `new-${(nextUid += 1)}`,
  id: null,
  company: "",
  role: "",
  from: "",
  to: "",
  ctc: "",
  reason: "",
  docs: {},
});

// The block's text values in PREV_FIELDS order; the amount loses its grouping commas ("12,00,000" → "1200000").
const prevText = (b) =>
  PREV_FIELDS.map((x) => {
    const v = String(b[x.key] ?? "").trim();
    return x.kind === "amount" ? v.replace(/,/g, "") : v;
  });

/** True when the blocks differ from the record or a block has a new file (`hasFiles`): the whole list is then sent. */
export function prevChanged(before, after, hasFiles = false) {
  if (hasFiles || before.length !== after.length) return true;
  return after.some(
    (b, i) => b.id !== before[i].id || prevText(b).join("|") !== prevText(before[i]).join("|"),
  );
}

/** Text entries of the blocks (prevN_id, prevN_company …). With no blocks left, an empty one clears the list. */
export function prevEntries(blocks) {
  if (!blocks.length) return [["prev1_company", ""]];
  const out = [];
  blocks.forEach((b, i) => {
    const n = i + 1;
    if (b.id) out.push([`prev${n}_id`, b.id]);
    PREV_FIELDS.forEach((x, j) => {
      const v = prevText(b)[j];
      if (v) out.push([`prev${n}_${x.key}`, v]);
    });
  });
  return out;
}

/** Problems of the blocks before sending, keyed like the backend (prev2_role …). */
export function prevProblems(blocks) {
  const out = {};
  const latest = lastJobDay();
  blocks.forEach((b, i) => {
    const n = i + 1;
    PREV_FIELDS.forEach((x) => {
      const v = String(b[x.key] ?? "").trim();
      const key = `prev${n}_${x.key}`;
      if (!v) {
        if (x.required) out[key] = REQUIRED;
      } else if (x.kind === "date") {
        if (!realDay(v) || v < FIRST_JOB_DAY) out[key] = "Enter a valid date";
        else if (v > latest) out[key] = "Today and future dates are not allowed";
      }
    });
    const from = String(b.from ?? "").trim();
    const to = String(b.to ?? "").trim();
    if (from && to && !out[`prev${n}_from`] && !out[`prev${n}_to`] && to <= from)
      out[`prev${n}_to`] = "Must be after From";
  });
  return out;
}

/**
 * Education, view only: HR keeps it (HR form "Education #1, #2 …"). One list of [label, value] pairs per row, in the
 * record's order (GET /employees/{id} or /me/record), empty values left out.
 */
export function educationRows(record) {
  return (record?.education ?? []).map((e) =>
    [
      ["Qualification", e.qualification],
      ["Institution", e.institution],
      ["Year of Passing", e.year_of_passing],
      ["Grade / CGPA", e.score ?? e.percentage],
    ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== ""),
  );
}

/** The tab a field or error key belongs to (prevN_… → previous, documents → their tab). */
export function tabOf(key) {
  if (/^prev\d+_/.test(key)) return "previous";
  const tab = EDIT_TABS.find(
    (t) =>
      (t.sections ?? []).some((s) => s.fields.some((x) => x.key === key)) ||
      (t.docs ?? []).includes(key),
  );
  if (tab) return tab.id;
  return key === "aadhar_card" || key === "driving_licence" ? "legal" : null;
}

/**
 * Job & Role, view only, as [label, value] rows (empty ones left out). `fmt.day` formats a date and `fmt.money` an
 * amount; both default to the raw value.
 */
export function jobRows(record, fmt = {}) {
  const r = record ?? {};
  const day = fmt.day ?? ((v) => v);
  const money = fmt.money ?? ((v) => v);
  const WORK_MODE = { office: "On-site", remote: "Remote", hybrid: "Hybrid" };
  const shift = r.shift
    ? [r.shift.name, [r.shift.start_time, r.shift.end_time].filter(Boolean).join(" – ")]
        .filter(Boolean)
        .join(" · ")
    : "";
  return [
    ["Company", r.company_name],
    ["Branch", r.branch_name],
    ["Employee ID", r.employee_code],
    ["Date of Joining", r.date_of_joining ? day(r.date_of_joining) : ""],
    ["Department", r.department],
    ["Designation", r.designation],
    ["Role (Access)", r.role_name],
    ["Employment Type", r.employment_type],
    ["Reporting Manager", r.reporting_manager?.name],
    ["HOD", r.hod?.name ?? r.hod_name],
    ["HR", r.hr_partner?.name],
    ["Probation Period", r.probation_months != null ? `${r.probation_months} months` : ""],
    ["Notice Period", r.notice_period_days != null ? `${r.notice_period_days} days` : ""],
    ["Work Location", WORK_MODE[r.work_mode] ?? r.work_mode],
    ["Shift", shift],
    ["Grade", r.grade],
    ["Skill Category", r.skill_category],
    ["Wage Type", r.wage_type],
    ["Annual CTC", r.ctc != null ? money(r.ctc) : ""],
    ["Daily Rate", r.daily_rate != null ? money(r.daily_rate) : ""],
  ].filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== "");
}

/** A backend field error for the form: "phone must be 10-15 digits…" → "Must be 10-15 digits…". */
export function fieldMessage(key, message) {
  const text = String(message ?? "")
    .replace(new RegExp(`^${key}\\s+`), "")
    .trim();
  return text ? text[0].toUpperCase() + text.slice(1) : "";
}

/** "married" → "Married" for display; a value outside the list is shown as it is. */
export const maritalLabel = (v) =>
  MARITAL_STATUSES.find((m) => m.value === String(v ?? "").toLowerCase())?.label ?? v;

/** The label of a field or document key, for messages that name it. */
export const labelOf = (key) => FIELD[key]?.label ?? EDIT_DOCS[key]?.label ?? key;
