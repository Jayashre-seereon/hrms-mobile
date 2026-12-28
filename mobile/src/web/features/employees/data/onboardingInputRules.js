/* eslint-disable */
// Copied from hrms-frontenddev/src/features/employees/data/onboardingInputRules.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
// What each text box of the employee onboarding / edit form accepts, keyed by the input's `name`.
//   clean(value)  -> runs on every keystroke / paste and drops what the field cannot hold
//   check(value)  -> message for a filled-in value that is still wrong on save ("" when fine)
//   refuse(value) -> what to say under the box when something typed is not accepted
//   format(value) -> like `check`, shown on leaving the box; the form has its own check of these on save
//   live          -> the `check` message also shows while the box is being filled
// The formats follow the server's rules (POST /employees/form).

const capitalFirst = (v) => v.replace(/^\p{L}/u, (c) => c.toUpperCase());

/** Keeps the `allowed` characters, starts at the first letter and capitalises it. */
const words = (allowed) => (v) =>
  capitalFirst(v.replace(allowed, "").replace(/^[^\p{L}]+/u, ""));

const digits = (max) => (v) => v.replace(/\D/g, "").slice(0, max);
const digitCount = (v) => v.replace(/\D/g, "").length;

/** Message for a number box: `other` matches a character it does not take. */
const refuseDigits = (max, other = /\D/) => (v) =>
  other.test(v) ? "only numbers are allowed" : digitCount(v) > max ? `at most ${max} digits are allowed` : "";

/** Message for a wording box: `other` matches a character it does not take. */
const refuseWords = (other) => (v) =>
  /\p{N}/u.test(v)
    ? "numbers are not allowed"
    : other.test(v)
      ? "this special character is not allowed"
      : /^[^\p{L}]/u.test(v)
        ? "must start with a letter"
        : "";

/** Digits that may be typed in groups ("1234 5678 9012"): at most `max` digits, spaces kept. */
const groupedDigits = (max) => (v) => {
  let count = 0;
  return v
    .replace(/[^\d ]/g, "")
    .replace(/^ +/, "")
    .replace(/\d| /g, (c) => (c === " " ? (count < max ? c : "") : ++count <= max ? c : ""));
};

/** Digits and spaces with an optional leading +, at most 15 digits. */
const phoneChars = (v) => {
  const plus = v.trimStart().startsWith("+") ? "+" : "";
  return plus + groupedDigits(15)(v);
};

const code = (max, other = /[^A-Z0-9]/g) => (v) => v.toUpperCase().replace(other, "").slice(0, max);

const refuseCode = (max, other = /[^A-Z0-9]/i, message = "only letters and numbers are allowed") => (v) =>
  other.test(v) ? message : v.length > max ? `at most ${max} characters are allowed` : "";

const matches = (pattern, message) => (v) => (pattern.test(v) ? "" : message);
/** `matches` for a value that may be typed with spaces. */
const unspaced = (pattern, message) => (v) => matches(pattern, message)(v.replace(/\s+/g, ""));

// A person's name: letters, spaces and . ' - only (no numbers), starting with a capital letter.
const person = (label) => ({
  label,
  clean: words(/[^\p{L} .'-]/gu),
  refuse: refuseWords(/[^\p{L} .'-]/u),
  check: matches(/^\p{Lu}[\p{L} .'-]*$/u, "must start with a capital letter and have no numbers"),
});

// Other wording that never holds a number (nationality, relationship, state …).
const text = (label) => ({
  label,
  clean: words(/[^\p{L} .,'&()/-]/gu),
  refuse: refuseWords(/[^\p{L} .,'&()/-]/u),
  check: matches(/^\p{Lu}[\p{L} .,'&()/-]*$/u, "must start with a capital letter and have no numbers"),
});

// Names that may contain numbers (an institution, a company): only the first letter is capitalised.
const title = (label) => ({ label, clean: capitalFirst });

const phone = (label) => ({
  label,
  clean: phoneChars,
  refuse: refuseDigits(15, /[^\d +]|.\+/),
  check: (v) => (digitCount(v) >= 10 && digitCount(v) <= 15 ? "" : "must have 10 to 15 digits"),
});

/** Whole years between a YYYY-MM-DD date and today. */
const ageOn = (iso, today = new Date()) => {
  const [y, m, d] = iso.split("-").map(Number);
  const before = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d);
  return today.getFullYear() - y - (before ? 1 : 0);
};

/** The number in an amount box without its grouping commas: "12,00,000" -> "1200000". */
export const plainAmount = (v) => String(v ?? "").replace(/,/g, "");

/**
 * An amount as shown in the box: digits and one decimal point (which cannot come first), with commas added in the
 * Indian grouping: "1200000.5" -> "12,00,000.5". Read it back with `plainAmount`.
 */
export const formatAmount = (v) => {
  const [whole, ...rest] = String(v ?? "").replace(/[^\d.]/g, "").replace(/^\.+/, "").split(".");
  const grouped = whole.replace(/\B(?=(\d{2})*\d{3}$)/g, ",");
  return rest.length ? `${grouped}.${rest.join("")}` : grouped;
};

const amount = (label) => ({
  label,
  clean: formatAmount,
  grouped: true,
  refuse: (v) => (/[^\d.,]/.test(v) ? "only numbers are allowed" : ""),
});

/** An e-mail address: no capital letters or spaces, and it cannot start with a number. */
const email = (v) => v.toLowerCase().replace(/\s/g, "").replace(/^\d+/, "");

const EMAIL = /^(?!.*\.\.)[a-z_][a-z0-9._%+-]*(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/;
// A web address with or without http(s)://, the same shape the server accepts.
const URL_SHAPE = /^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;

const link = (label, example) => ({
  label,
  tab: "personal",
  check: (v) => (v.length <= 255 && URL_SHAPE.test(v) ? "" : `enter a valid link, like ${example}`),
});

const isoDate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The limits of the previous-employment date boxes: today and later cannot be picked. */
export const FIRST_JOB_DATE = "1950-01-01";
/** The earliest joining date of a new employee: tomorrow. */
export const firstJoiningDate = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return isoDate(d);
};

export const lastJobDate = () => {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return isoDate(d);
};

/** The other box of a From / To pair: prev2_to -> prev2_from. */
const pairOf = (name) => name.replace(/(from|to)$/, (end) => (end === "from" ? "to" : "from"));

const jobDate = (label) => ({
  label,
  tab: "previous",
  live: true,
  check: (v, { name, valueOf }) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < FIRST_JOB_DATE) return "enter a valid date";
    if (v > lastJobDate()) return "today and future dates are not allowed";
    const from = name.endsWith("_to") ? valueOf(pairOf(name)) : "";
    return from && v <= from ? "must be after the From date" : "";
  },
});

// A qualification or institution: may hold numbers ("Class 10"), but is not only numbers.
const academic = (label) => ({
  label,
  tab: "previous",
  clean: (v) => capitalFirst(v.replace(/[^\p{L}\p{N} .,'&()/+-]/gu, "").replace(/^\s+/, "")),
  refuse: (v) => (/[^\p{L}\p{N} .,'&()/+-]/u.test(v) ? "this special character is not allowed" : ""),
  check: matches(/\p{L}/u, "cannot be only numbers or symbols"),
});

/** A box of the Bank tab holding 2 to 100 characters; `other` matches a character it does not take. */
const bankText = (label, other, refuse) => {
  const every = new RegExp(other.source, "gu");
  return {
    label,
    tab: "bank",
    clean: (v) => capitalFirst(v.replace(every, "").replace(/^[^\p{L}\p{N}]+/u, "")).slice(0, 100),
    refuse: (v) => refuse(v) || (v.length > 100 ? "at most 100 characters are allowed" : ""),
    check: (v) =>
      v.length < 2 ? "must have at least 2 characters" : v.length > 100 || other.test(v) ? refuse(v) || "is too long" : "",
  };
};
/** Letters and spaces only: the account holder and the bank. */
const bankName = (label) => bankText(label, /[^\p{L} ]/u, refuseWords(/[^\p{L} ]/u));

const RULES = {
  // Personal
  firstName: { ...person("First name"), tab: "personal" },
  lastName: { ...person("Last name"), tab: "personal" },
  // Only a new employee: an existing one keeps the date they joined on.
  doj: {
    label: "Date of joining",
    tab: "job",
    live: true,
    createOnly: true,
    check: (v) =>
      !/^\d{4}-\d{2}-\d{2}$/.test(v) || v < FIRST_JOB_DATE ? "enter a valid date" : "",
  },
  dob: {
    label: "Date of birth",
    tab: "personal",
    live: true,
    check: (v) => (ageOn(v) >= 18 ? "" : "must make the employee at least 18 years old"),
  },
  fatherSpouse: { ...person("Father / Mother / Spouse name"), tab: "personal" },
  fatherName: { ...person("Father's name"), tab: "personal" },
  motherName: { ...person("Mother's name"), tab: "personal" },
  spouseName: { ...person("Spouse's name"), tab: "personal" },
  emergencyName: { ...person("Emergency contact name"), tab: "personal" },
  emergencyRelation: { ...text("Emergency contact relationship"), tab: "personal" },
  nationality: { ...text("Nationality"), tab: "personal" },
  religion: { ...text("Religion"), tab: "personal" },
  placeOfBirth: { ...text("Place of birth"), tab: "personal" },
  personalEmail: {
    label: "Personal email",
    tab: "personal",
    clean: email,
    refuse: (v) =>
      /\p{Lu}/u.test(v)
        ? "capital letters are not allowed"
        : /\s/.test(v)
          ? "spaces are not allowed"
          : /^\d/.test(v)
            ? "cannot start with a number"
            : "",
    check: matches(EMAIL, "enter a valid email address, like name@example.com"),
  },
  linkedin: link("LinkedIn", "linkedin.com/in/ananya"),
  github: link("GitHub", "github.com/ananya"),
  twitter: link("Twitter / X", "x.com/ananya"),
  website: link("Website", "https://ananya.dev"),
  phone: { ...phone("Mobile number"), tab: "personal" },
  whatsapp: { ...phone("WhatsApp number"), tab: "personal" },
  emergencyPhone: { ...phone("Emergency contact number"), tab: "personal" },
  // Legal. Aadhaar, PAN, UAN, ESIC, account number and IFSC formats are already checked by the form on save.
  aadhaar: {
    label: "Aadhaar number",
    clean: groupedDigits(12),
    refuse: (v) => refuseDigits(12, /[^\d ]/)(v) || (/^\s*[01]/.test(v) ? "cannot start with 0 or 1" : ""),
    format: (v) => (/^[01]/.test(v) ? "cannot start with 0 or 1" : unspaced(/^\d{12}$/, "must be 12 digits")(v)),
  },
  pan: {
    label: "PAN",
    clean: code(10),
    refuse: (v) =>
      refuseCode(10)(v) ||
      (/^([A-Z]{0,5}|[A-Z]{5}\d{0,4}|[A-Z]{5}\d{4}[A-Z])$/i.test(v)
        ? ""
        : "needs 5 letters, then 4 numbers, then 1 letter"),
    format: matches(/^[A-Z]{5}\d{4}[A-Z]$/i, "must be in the format ABCDE1234F"),
  },
  uan: {
    label: "UAN",
    clean: groupedDigits(12),
    refuse: refuseDigits(12, /[^\d ]/),
    format: unspaced(/^\d{12}$/, "must be 12 digits"),
  },
  esiNo: { label: "ESI number", clean: digits(10), refuse: refuseDigits(10), format: matches(/^\d{10}$/, "must be 10 digits") },
  drivingLicence: {
    label: "Driving licence number",
    tab: "legal",
    trim: true,
    clean: (v) => code(30, /[^A-Z0-9 /-]/g)(v.replace(/^\s+/, "")),
    refuse: refuseCode(30, /[^A-Z0-9 /-]/i, "only letters, numbers, spaces, / and - are allowed"),
    check: matches(/^[A-Z0-9][A-Z0-9 /-]{3,29}$/i, "must be 4 to 30 letters / digits"),
  },
  passport: {
    label: "Passport number",
    tab: "legal",
    clean: code(8),
    refuse: (v) => refuseCode(8)(v) || (/^([A-Z]\d{0,7})?$/i.test(v) ? "" : "needs 1 letter followed by 7 digits"),
    check: matches(/^[A-Z]\d{7}$/i, "must be a letter followed by 7 digits, like M1234567"),
  },
  pfMemberId: {
    label: "PF member ID",
    tab: "legal",
    clean: (v) => v.replace(/[^A-Za-z0-9/-]/g, ""),
    refuse: (v) => (/[^A-Za-z0-9/-]/.test(v) ? "only letters, numbers, / and - are allowed" : ""),
    check: matches(/^[A-Za-z0-9/-]+$/, "only letters, numbers, / and - are allowed"),
  },
  nominee: { ...person("Nominee name"), tab: "legal" },
  // Bank
  bankHolder: bankName("Account holder name"),
  bankName: bankName("Bank name"),
  bankBranch: bankText("Branch", /[^\p{L}\p{N} .,'&()#/-]/u, (v) =>
    /[^\p{L}\p{N} .,'&()#/-]/u.test(v) ? "this special character is not allowed" : "",
  ),
  accountNo: {
    label: "Account number",
    clean: digits(18),
    refuse: refuseDigits(18),
    format: matches(/^\d{6,18}$/, "must be 6 to 18 digits"),
  },
  accountNo2: {
    label: "Re-entered account number",
    clean: digits(18),
    refuse: refuseDigits(18),
    // Left empty while there is an account number is a mismatch too.
    requiredWith: "accountNo",
    format: (v, { valueOf }) => (v === valueOf("accountNo") ? "" : "does not match the account number"),
  },
  ifsc: {
    label: "IFSC code",
    clean: code(11),
    refuse: (v) =>
      refuseCode(11)(v) ||
      (/^([A-Z]{0,4}|[A-Z]{4}0[A-Z0-9]{0,6})$/i.test(v) ? "" : "needs 4 letters, then 0, then 6 letters or numbers"),
    format: matches(/^[A-Z]{4}0[A-Z0-9]{6}$/i, "must look like HDFC0001234"),
  },
  // Job
  ctc: amount("Annual CTC"),
  dailyRate: amount("Daily rate"),
  ptState: { ...text("Professional tax state"), tab: "job" },
};

/** Previous employer boxes are numbered: prev1_company, prev2_ctc … */
const PREVIOUS = {
  company: title("Company name"),
  role: title("Designation"),
  reason: title("Reason for leaving"),
  ctc: amount("Previous CTC"),
  from: jobDate("From date"),
  to: jobDate("To date"),
};

/** Education boxes are numbered the same way: edu1_qualification, edu2_year … */
const EDUCATION = {
  qualification: academic("Qualification"),
  institution: academic("Institution"),
  year: {
    label: "Year of passing",
    tab: "previous",
    clean: digits(4),
    refuse: refuseDigits(4),
    check: (v) =>
      /^\d{4}$/.test(v) && v >= 1950 && v <= new Date().getFullYear()
        ? ""
        : `must be a year from 1950 to ${new Date().getFullYear()}`,
  },
  score: {
    label: "Grade / CGPA",
    tab: "previous",
    clean: (v) => v.replace(/[^A-Za-z0-9 .%+-]/g, "").replace(/^\s+/, ""),
    refuse: (v) => (/[^A-Za-z0-9 .%+-]/.test(v) ? "this special character is not allowed" : ""),
    check: (v) => (/^\d+(\.\d+)?\s*%?$/.test(v) && parseFloat(v) > 100 ? "cannot be more than 100" : ""),
  },
};

const ruleFor = (name) =>
  RULES[name] ??
  PREVIOUS[/^prev\d+_(\w+)$/.exec(name ?? "")?.[1]] ??
  EDUCATION[/^edu\d+_(\w+)$/.exec(name ?? "")?.[1]];

/** A saved ID or account number comes back masked ("XXXX1234") and must be left as it is. */
const isMasked = (v) => /^X{4}/i.test(v);

/**
 * For forms that keep their values in state (My Profile → Edit profile on web and mobile): `value` as the box named
 * `name` would hold it. `name` is the onboarding form's input name ("phone", "pan", "prev1_company" …).
 */
export function cleanInput(name, value) {
  const rule = ruleFor(name);
  const text = String(value ?? "");
  return rule && !isMasked(text) ? rule.clean(text) : text;
}

/** What is still wrong with a filled-in `value` for the box named `name` ("Must have 10 to 15 digits"), or "". */
export function inputProblem(name, value) {
  const rule = ruleFor(name);
  const text = String(value ?? "").trim();
  if (!rule?.check || !text || isMasked(text)) return "";
  const problem = rule.check(text);
  return problem ? problem[0].toUpperCase() + problem.slice(1) : "";
}

/** `onInputCapture` of the form: cleans the box being typed in, before its own `onChange` reads it. */
export function applyInputRule(event) {
  const input = event.target;
  const rule = ruleFor(input.name);
  if (!rule?.clean || event.nativeEvent.isComposing || isMasked(input.value)) return;
  const next = rule.clean(input.value);
  if (next === input.value) return;
  // Keep the cursor where the user was typing.
  const caret = input.selectionStart;
  let at = null;
  if (caret !== null && rule.grouped) {
    // Commas move as the number grows, so the cursor is placed after the same number of digits as before.
    let left = plainAmount(rule.clean(input.value.slice(0, caret))).length;
    for (at = 0; at < next.length && left > 0; at += 1) if (next[at] !== ",") left -= 1;
    // The Delete key on a comma steps over it; it would otherwise come back in front of the cursor for ever.
    if (event.nativeEvent.inputType === "deleteContentForward" && next[at] === ",") at += 1;
  } else if (caret !== null) {
    at = Math.max(0, caret - Math.max(0, input.value.length - next.length));
  }
  input.value = next;
  if (at !== null) input.setSelectionRange(at, at);
}

/**
 * The message to show under a box: "" to clear it, undefined for a box that has no rule to report.
 * While typing (`leaving` false) it names what the box just refused, so read it before `applyInputRule` drops it.
 * On leaving the box it says what is still wrong with the value as a whole.
 */
export function liveInputError(input, leaving = false) {
  const rule = ruleFor(input.name);
  if (!rule?.refuse && !rule?.check && !rule?.format) return undefined;
  if (rule.createOnly && input.form?.dataset.mode === "edit") return undefined;
  // A date typed only in part, or one that does not exist, reads as an empty value.
  if (input.validity?.badInput) return leaving ? `${rule.label}: enter a valid date` : "";
  const value = input.value;
  const missing = leaving && !value && rule.requiredWith && input.form?.elements.namedItem(rule.requiredWith)?.value;
  if (!missing && (!value.trim() || isMasked(value))) return "";
  const context = { name: input.name, valueOf: (n) => input.form?.elements.namedItem(n)?.value ?? "" };
  let problem = "";
  if (!leaving && rule.refuse) problem = rule.refuse(value);
  // A year still being typed starts with 0 ("0002"): wait for the rest of it.
  else if (leaving || (rule.live && !value.startsWith("0"))) {
    problem = (rule.check ?? rule.format)?.(value.trim(), context) ?? "";
  }
  return problem ? `${rule.label}: ${problem}` : "";
}

/** Drops the spaces around a value that must not keep them, when its box is left. */
export function trimInput(input) {
  if (ruleFor(input.name)?.trim) input.value = input.value.trim();
}

/**
 * First wrong value on save, as `{ message, tab }`, or null. Covers values that were not typed here (filled from a
 * candidate, or already on the record). On edit, a value left as it was saved is not re-checked.
 */
export function findInputError(values, saved) {
  const valueOf = (name) => String(values[name] ?? "").trim();
  const unchanged = (name) => Boolean(saved) && valueOf(name) === String(saved[name] ?? "").trim();
  const numbered = Object.keys(values).filter((name) => /^(prev|edu)\d+_/.test(name));
  for (const name of [...Object.keys(RULES), ...numbered]) {
    const rule = ruleFor(name);
    const value = valueOf(name);
    if (!rule?.check || !value || isMasked(value) || (rule.createOnly && saved)) continue;
    // A To date is checked again when its From date changed.
    if (unchanged(name) && (!name.endsWith("_to") || unchanged(pairOf(name)))) continue;
    const problem = rule.check(value, { name, valueOf });
    if (problem) return { name, message: `${rule.label}: ${problem}`, tab: rule.tab };
  }
  return null;
}
