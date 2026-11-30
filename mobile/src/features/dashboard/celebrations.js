/** Upcoming birthdays, work anniversaries and retirements — same maths as the web notifications-data.js. */
export const RETIREMENT_AGE = 58;

/** "YYYY-MM-DD" as a local calendar date (new Date(string) would be UTC midnight). */
const localDate = (s) => {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y || 1970, (m || 1) - 1, d || 1);
};
const startOfToday = (now) => new Date(now.getFullYear(), now.getMonth(), now.getDate());
const daysBetween = (a, b) => Math.round((+b - +a) / 86400000);

function nextAnniversary(date, today) {
  let next = new Date(today.getFullYear(), date.getMonth(), date.getDate());
  if (next < today) next = new Date(today.getFullYear() + 1, date.getMonth(), date.getDate());
  return next;
}

function ageOn(birth, on) {
  const had = on.getMonth() > birth.getMonth() || (on.getMonth() === birth.getMonth() && on.getDate() >= birth.getDate());
  return on.getFullYear() - birth.getFullYear() - (had ? 0 : 1);
}

const soonest = (a, b) => a.daysAway - b.daysAway;

export function upcomingBirthdays(people, withinDays = 7, now = new Date()) {
  const today = startOfToday(now);
  return people
    .filter((p) => p.dob)
    .map((p) => {
      const birth = localDate(p.dob);
      const next = nextAnniversary(birth, today);
      return { ...p, daysAway: daysBetween(today, next), age: ageOn(birth, next) };
    })
    .filter((p) => p.daysAway <= withinDays)
    .sort(soonest);
}

export function upcomingAnniversaries(people, withinDays = 7, now = new Date()) {
  const today = startOfToday(now);
  return people
    .filter((p) => p.doj)
    .map((p) => {
      const joined = localDate(p.doj);
      const next = nextAnniversary(joined, today);
      return { ...p, daysAway: daysBetween(today, next), years: next.getFullYear() - joined.getFullYear() };
    })
    .filter((p) => p.daysAway <= withinDays && p.years > 0)
    .sort(soonest);
}

export function upcomingRetirements(people, withinDays = 90, now = new Date()) {
  const today = startOfToday(now);
  return people
    .filter((p) => p.dob)
    .map((p) => {
      const birth = localDate(p.dob);
      const retires = new Date(birth.getFullYear() + RETIREMENT_AGE, birth.getMonth(), birth.getDate());
      return { ...p, daysAway: daysBetween(today, retires), age: ageOn(birth, today), date: retires };
    })
    .filter((p) => p.daysAway >= 0 && p.daysAway <= withinDays)
    .sort(soonest);
}
