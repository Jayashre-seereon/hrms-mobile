// Scoring of the manager's team review (inline in the web TeamReviewForm.jsx).
export const bandFor = (s) =>
  s >= 4.5
    ? '5 — Outstanding'
    : s >= 3.75
      ? '4 — Exceeds'
      : s >= 2.75
        ? '3 — Meets'
        : s >= 1.75
          ? '2 — Partially Meets'
          : '1 — Below';

/** 50 % goals · 50 % parameters (each weighted); one side alone when the other is unrated. */
export function weightedScore(params, goals) {
  const pw = params.filter((p) => p.rating).reduce((s, p) => s + p.weight, 0);
  const ps = pw ? params.filter((p) => p.rating).reduce((s, p) => s + (p.rating ?? 0) * p.weight, 0) / pw : 0;
  const gw = goals.filter((g) => g.rating).reduce((s, g) => s + g.weight, 0);
  const gs = gw ? goals.filter((g) => g.rating).reduce((s, g) => s + (g.rating ?? 0) * g.weight, 0) / gw : 0;
  if (!pw && !gw) return null;
  if (!pw) return +gs.toFixed(2);
  if (!gw) return +ps.toFixed(2);
  return +(ps * 0.5 + gs * 0.5).toFixed(2);
}
