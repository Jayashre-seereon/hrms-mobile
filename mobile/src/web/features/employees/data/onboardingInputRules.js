/* eslint-disable */
// Copied from hrms-frontenddev/src/features/employees/data/onboardingInputRules.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
// What each text box of the employee onboarding / edit form accepts, keyed by the input's `name`.
//   clean(value)  -> runs on every keystroke / paste and drops what the field cannot hold
//   check(value)  -> message for a filled-in value that is still wrong on save ("" when fine)
// The formats follow the server's rules (POST /employees/form).

const capitalFirst = (v) => v.replace(/^\p{L}/u, (c) => c.toUpperCase());

/** Keeps the `allowed` characters, starts at the first letter and capitalises it. */
const words = (allowed) => (v) =>
  capitalFirst(v.replace(allowed, "").replace(/^[^\p{L}]+/u, ""));

const digits = (max) => (v) => v.replace(/\D/g, "").slice(0, max);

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

const matches = (pattern, message) => (v) => (pattern.test(v) ? "" : message);
const digitCount = (v) => v.replace(/\D/g, "").length;

// A person's name: letters, spaces and . ' - only (no numbers), starting with a capital letter.
const person = (label) => ({
  label,
  clean: words(/[^\p{L} .'-]/gu),
  check: matches(/^\p{Lu}[\p{L} .'-]*$/u, "must start with a capital letter and have no numbers"),
});

// Other wording that never holds a number (nationality, relationship, state …).
const text = (label) => ({
  label,
  clean: words(/[^\p{L} .,'&()/-]/gu),
  check: matches(/^\p{Lu}[\p{L} .,'&()/-]*$/u, "must start with a capital letter and have no numbers"),
});

// Names that may contain numbers (an institution, a company): only the first letter is capitalised.
const title = (label) => ({ label, clean: capitalFirst });

const phone = (label) => ({
  label,
  clean: phoneChars,
  check: (v) => (digitCount(v) >= 10 && digitCount(v) <= 15 ? "" : "must have 10 to 15 digits"),
});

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

const amount = (label) => ({ label, clean: formatAmount, grouped: true });

/** An e-mail address: no capital letters or spaces, and it cannot start with a number. */
const email = (v) => v.toLowerCase().replace(/\s/g, "").replace(/^\d+/, "");

const RULES = {
  // Personal
  firstName: { ...person("First name"), tab: "personal" },
  lastName: { ...person("Last name"), tab: "personal" },
  fatherSpouse: { ...person("Father / Mother / Spouse name"), tab: "personal" },
  emergencyName: { ...person("Emergency contact name"), tab: "personal" },
  emergencyRelation: { ...text("Emergency contact relationship"), tab: "personal" },
  nationality: { ...text("Nationality"), tab: "personal" },
  religion: { ...text("Religion"), tab: "personal" },
  placeOfBirth: { ...text("Place of birth"), tab: "personal" },
  personalEmail: {
    label: "Personal email",
    tab: "personal",
    clean: email,
    check: matches(/^[^\s\dA-Z][^\sA-Z]*@[^\s@A-Z]+\.[^\s@A-Z]+$/, "must be a valid address in small letters that does not start with a number"),
  },
  phone: { ...phone("Mobile number"), tab: "personal" },
  whatsapp: { ...phone("WhatsApp number"), tab: "personal" },
  emergencyPhone: { ...phone("Emergency contact number"), tab: "personal" },
  // Previous employment & education
  qualification: { ...title("Highest qualification"), tab: "previous" },
  institution: { ...title("Institution"), tab: "previous" },
  yearOfPassing: {
    label: "Year of passing",
    tab: "previous",
    clean: digits(4),
    check: (v) =>
      /^\d{4}$/.test(v) && v >= 1950 && v <= new Date().getFullYear()
        ? ""
        : `must be a year from 1950 to ${new Date().getFullYear()}`,
  },
  // Legal. Aadhaar, PAN, UAN, ESIC, account number and IFSC formats are already checked by the form on save.
  aadhaar: { label: "Aadhaar number", clean: groupedDigits(12) },
  pan: { label: "PAN", clean: code(10) },
  uan: { label: "UAN", clean: groupedDigits(12) },
  esiNo: { label: "ESI number", clean: digits(10) },
  drivingLicence: {
    label: "Driving licence number",
    tab: "legal",
    clean: code(30, /[^A-Z0-9 /-]/g),
    check: matches(/^[A-Z0-9][A-Z0-9 /-]{3,29}$/i, "must be 4 to 30 letters / digits"),
  },
  passport: {
    label: "Passport number",
    tab: "legal",
    clean: code(8),
    check: matches(/^[A-Z]\d{7}$/i, "must be a letter followed by 7 digits, like M1234567"),
  },
  nominee: { ...person("Nominee name"), tab: "legal" },
  // Bank
  bankHolder: { ...person("Account holder name"), tab: "bank" },
  bankName: { ...text("Bank name"), tab: "bank" },
  bankBranch: { ...title("Branch"), tab: "bank" },
  accountNo: { label: "Account number", clean: digits(18) },
  accountNo2: { label: "Re-entered account number", clean: digits(18) },
  ifsc: { label: "IFSC code", clean: code(11) },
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
};

const ruleFor = (name) => RULES[name] ?? PREVIOUS[/^prev\d+_(\w+)$/.exec(name ?? "")?.[1]];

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
  if (!rule || event.nativeEvent.isComposing || isMasked(input.value)) return;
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
 * First wrong value on save, as `{ message, tab }`, or null. Covers values that were not typed here (filled from a
 * candidate, or already on the record). On edit, a value left as it was saved is not re-checked.
 */
export function findInputError(values, saved) {
  for (const [name, rule] of Object.entries(RULES)) {
    const value = String(values[name] ?? "").trim();
    if (!rule.check || !value || isMasked(value)) continue;
    if (saved && value === String(saved[name] ?? "").trim()) continue;
    const problem = rule.check(value);
    if (problem) return { message: `${rule.label} ${problem}`, tab: rule.tab };
  }
  return null;
}
