/* eslint-disable */
// Copied from hrms-frontenddev/src/features/recruitment/data/recruitment-engine.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
// -----------------------------------------------------------------------------
// Recruitment engine (UI-only): job posts with JD → applicants from every source → auto / manual shortlisting with
// ATS scores → interview scheduling (dynamic type, online / in-person) → round feedback + assessment scorecard →
// "fit for the job" → finalised candidates → auto-generated, editable offer → send (candidate link).
// -----------------------------------------------------------------------------
import { createPersistentStore } from "@/web/lib/persist";
import {
  addScorecard,
  createOffer,
  offerStore,
  onOfferDecision,
  sendOffer,
} from "@/web/features/recruitment/data/onboarding-data";
import { useSessionStore } from "@/web/features/auth/data/session-store";
import { useActiveOrgId } from "@/web/features/organization/data/group-data";
import { useScope, useScopeMatch } from "@/web/features/organization/data/tenancy";

/**
 * @typedef {"Applied" | "Shortlisted" | "Interviewing" | "Finalised" | "Offered" | "Onboarding" | "Rejected"} ApplicantStage
 */
export const APPLICANT_STAGES = [
  "Applied",
  "Shortlisted",
  "Interviewing",
  "Finalised",
  "Offered",
  "Onboarding",
];
/**
 * @typedef {"Online" | "In-person"} InterviewMode
 */
/**
 * @typedef {"Scheduled" | "Completed" | "No-show" | "Cancelled"} InterviewStatus
 */
/**
 * @typedef {Object} Interview
 * @property {string} id
 * @property {string} round
 * @property {string} type
 * @property {InterviewMode} mode
 * @property {string} date
 * @property {string} time
 * @property {number} durationMin
 * @property {string} panel
 * @property {string} link
 * @property {string} venue
 * @property {InterviewStatus} status
 * @property {string} scheduledBy
 * @property {string} scheduledOn
 * @property {string} [feedback]
 * @property {"Proceed to next round" | "Fit for the job" | "Reject" | "Hold"} [result]
 * @property {string} [scorecardId]
 * @property {string} [completedOn]
 * @property {string} [completedBy]
 */
/**
 * @typedef {Object} Applicant
 * @property {string} id
 * @property {string} jobId
 * @property {string} jobTitle
 * @property {string} name
 * @property {string} email
 * @property {string} phone
 * @property {string} source
 * @property {string} currentCompany
 * @property {number} experienceYears
 * @property {number} currentCtc
 * @property {number} expectedCtc
 * @property {string[]} skills
 * @property {string} education
 * @property {number} noticeDays
 * @property {string} location
 * @property {string} cvFile
 * @property {string} coverNote
 * @property {string} appliedOn
 * @property {ApplicantStage} stage
 * @property {{ score: number, remarks: string, reasons: string[], ranAt: string }} [ats]
 * @property {{ by: string, how: "Auto" | "Manual", on: string }} [shortlist]
 * @property {Interview[]} interviews
 * @property {string} currentRound
 * @property {string} [finalisedOn]
 * @property {string} [finalisedBy]
 * @property {string} [offerId]
 * @property {string} [rejectedReason]
 * @property {{ at: string, by: string, action: string }[]} history
 */

const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------ Job posts (extend the legacy postings with JD + status) ------------------------------ */
/**
 * @typedef {JobPosting & { jdFile?: string, department?: string, grade?: string, status?: "Open" | "On Hold" | "Closed", createdOn?: string, createdBy?: string, orgId?: string }} JobPost
 */
export const HQ_ORG = "ORG-SEEREON";
export const jobOrgId = (j) => j?.orgId ?? HQ_ORG;
export const jobPostStore = createPersistentStore("seereon.recruit.jobs", []);
// The sample jobs that used to be built in are still stored in browsers that opened the app before: remove them.
const isSampleJob = (j) => j.source !== "api" && /^JP-100[1-4]$/.test(j.id);
if (jobPostStore.get().some(isSampleJob)) jobPostStore.set((l) => l.filter((j) => !isSampleJob(j)));
export const useJobPosts = () => jobPostStore.use();
/** Application form of each job, kept in this browser until the backend stores it. */
export const jobFormStore = createPersistentStore("seereon.recruit.job-forms", {});

/* ------------------------------------ Applicants ------------------------------------ */
export const applicantStore = createPersistentStore("seereon.recruit.applicants", []);
// Sample applicants that used to be built in are still stored in older browsers. Matched by id AND e-mail: their ids are
// free again, so a real applicant can have the same one.
const SAMPLE_APPLICANTS = {
  "CND-001": "meera.r@mail.com",
  "CND-002": "sahil.b@mail.com",
  "CND-003": "tanvi.s@mail.com",
  "CND-004": "imran.q@mail.com",
  "CND-005": "ananya.m@mail.com",
  "CND-006": "rohan.p@mail.com",
  "CND-007": "priyanka.d@mail.com",
  "CND-008": "vikram.n@mail.com",
};
const isSampleApplicant = (a) => SAMPLE_APPLICANTS[a.id] === a.email;
if (applicantStore.get().some(isSampleApplicant))
  applicantStore.set((l) => l.filter((a) => !isSampleApplicant(a)));
export const useApplicants = () => applicantStore.use();
const patch = (id, fn) => applicantStore.set((l) => l.map((a) => (a.id === id ? fn(a) : a)));
const log = (a, by, action) => ({ ...a, history: [...a.history, { at: today(), by, action }] });

/** An applicant already on file for the same job with this e-mail (duplicate applications / referrals). */
export const findDuplicateApplicant = (email, jobId) =>
  applicantStore
    .get()
    .find(
      (a) =>
        a.jobId === jobId &&
        a.email.trim().toLowerCase() === email.trim().toLowerCase() &&
        a.stage !== "Rejected",
    ) ?? null;

export function addApplicant(input, by) {
  const id = `CND-${String(applicantStore.get().reduce((m, a) => Math.max(m, Number(/^CND-(\d+)$/.exec(a.id)?.[1]) || 0), 0) + 1).padStart(3, "0")}`;
  const row = {
    ...input,
    id,
    appliedOn: today(),
    stage: "Applied",
    interviews: [],
    currentRound: "",
    history: [{ at: today(), by, action: `Applied via ${input.source}` }],
  };
  applicantStore.set((l) => [row, ...l]);
  return row;
}
export const updateApplicant = (id, p, by) =>
  patch(id, (a) => log({ ...a, ...p }, by, "Profile updated"));

/* ------------------------------------ ATS shortlisting engine ------------------------------------ */
export function atsScore(a, job) {
  const req = job.skills
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const have = a.skills.map((s) => s.toLowerCase());
  const matched = req.filter((r) => have.some((h) => h.includes(r) || r.includes(h)));
  const skillPct = req.length ? matched.length / req.length : 0.5;
  const minE = Number(job.minExp) || 0,
    maxE = Number(job.maxExp) || 99;
  const expFit =
    a.experienceYears >= minE && a.experienceYears <= maxE
      ? 1
      : a.experienceYears < minE
        ? Math.max(0, 1 - (minE - a.experienceYears) / Math.max(minE, 1))
        : Math.max(0.6, 1 - (a.experienceYears - maxE) / 10);
  const minS = Number(job.minSalary) || 0,
    maxS = Number(job.maxSalary) || Infinity;
  const ctcFit =
    a.expectedCtc <= maxS ? 1 : Math.max(0, 1 - (a.expectedCtc - maxS) / Math.max(maxS, 1));
  const noticeFit = a.noticeDays <= 30 ? 1 : a.noticeDays <= 60 ? 0.8 : 0.6;
  const eduFit = /m\.?tech|mba|ca\b|nit|iit|kiit/i.test(a.education) ? 1 : 0.8;
  const sourceFit = a.source === "Referral" ? 1 : 0.9;
  const score = Math.round(
    skillPct * 45 + expFit * 20 + ctcFit * 15 + noticeFit * 10 + eduFit * 5 + sourceFit * 5,
  );
  const reasons = [];
  reasons.push(
    `${matched.length}/${req.length} required skills matched${matched.length ? ` (${matched.join(", ")})` : ""}`,
  );
  reasons.push(
    a.experienceYears >= minE && a.experienceYears <= maxE
      ? `Experience ${a.experienceYears} yrs within ${minE}–${maxE} yrs band`
      : `Experience ${a.experienceYears} yrs outside ${minE}–${maxE} yrs band`,
  );
  reasons.push(
    a.expectedCtc <= maxS
      ? `Expected CTC ₹${a.expectedCtc.toLocaleString("en-IN")} within budget`
      : `Expected CTC ₹${a.expectedCtc.toLocaleString("en-IN")} exceeds the ₹${maxS.toLocaleString("en-IN")} ceiling`,
  );
  if (a.noticeDays <= 30) reasons.push(`Short notice (${a.noticeDays} days)`);
  else reasons.push(`Notice period ${a.noticeDays} days`);
  if (a.source === "Referral") reasons.push("Employee referral");
  if (minS && a.expectedCtc < minS) reasons.push("Expected CTC below band — verify seniority");
  const remarks =
    score >= 80
      ? "Strong match — recommend shortlisting"
      : score >= 65
        ? "Good match — pass screening"
        : score >= 50
          ? "Partial match — consider if pipeline is thin"
          : "Weak match";
  return { score, remarks, reasons, ranAt: today() };
}

/** Runs the ATS across a job's applicants; shortlists everyone at or above the cutoff. */
export function runAutoShortlist(jobId, by, cutoff = 65) {
  const job = jobPostStore.get().find((j) => j.id === jobId);
  if (!job) return { ok: false, message: "Job post not found.", shortlisted: 0, scored: 0 };
  let shortlisted = 0,
    scored = 0;
  applicantStore.set((l) =>
    l.map((a) => {
      if (a.jobId !== jobId) return a;
      const ats = atsScore(a, job);
      scored++;
      if (a.stage === "Applied" && ats.score >= cutoff) {
        shortlisted++;
        return log(
          {
            ...a,
            ats,
            stage: "Shortlisted",
            shortlist: { by: `ATS (${by.name})`, how: "Auto", on: today() },
          },
          by.name,
          `Auto-shortlisted · ATS ${ats.score}`,
        );
      }
      return { ...a, ats };
    }),
  );
  return {
    ok: true,
    message: `ATS scored ${scored} applicant(s) for ${job.title}; ${shortlisted} shortlisted at ≥ ${cutoff}.`,
    shortlisted,
    scored,
  };
}
export function shortlistManually(id, by) {
  const a = applicantStore.get().find((x) => x.id === id);
  if (!a) return { ok: false, message: "Candidate not found." };
  if (a.stage !== "Applied")
    return { ok: false, message: `${a.name} is already ${stageLabel(a.stage).toLowerCase()}.` };
  patch(id, (a) =>
    log(
      { ...a, stage: "Shortlisted", shortlist: { by: by.name, how: "Manual", on: today() } },
      by.name,
      "Passed screening",
    ),
  );
  return { ok: true, message: "Screening passed — schedule the interview from Step 3." };
}
export function rejectApplicant(id, by, reason) {
  patch(id, (a) =>
    log({ ...a, stage: "Rejected", rejectedReason: reason }, by.name, `Rejected — ${reason}`),
  );
  return { ok: true, message: "Candidate rejected." };
}

/* ------------------------------------ Interviews ------------------------------------ */
export function scheduleInterview(id, input, by) {
  if (!input.date || !input.time) return { ok: false, message: "Date and time are required." };
  if (input.mode === "Online" && !input.link.trim())
    return { ok: false, message: "Add the meeting link for an online interview." };
  if (input.mode === "In-person" && !input.venue.trim())
    return { ok: false, message: "Add the venue for an in-person interview." };
  const cur = applicantStore.get().find((x) => x.id === id);
  if (!cur) return { ok: false, message: "Candidate not found." };
  if (cur.stage !== "Shortlisted" && cur.stage !== "Interviewing")
    return {
      ok: false,
      message: `${cur.name} is ${stageLabel(cur.stage).toLowerCase()} — only candidates who passed screening can be interviewed.`,
    };
  if (cur.interviews.some((i) => i.status === "Scheduled"))
    return { ok: false, message: "An interview is already scheduled — record its feedback first." };
  patch(id, (a) => {
    const iv = {
      ...input,
      id: `INT-${a.id.slice(-3)}-${a.interviews.length + 1}`,
      status: "Scheduled",
      scheduledBy: by.name,
      scheduledOn: today(),
    };
    return log(
      { ...a, stage: "Interviewing", currentRound: input.round, interviews: [...a.interviews, iv] },
      by.name,
      `${input.round} (${input.type}, ${input.mode}) scheduled for ${input.date} ${input.time}`,
    );
  });
  return { ok: true, message: `Interview scheduled — invite e-mailed to the candidate and panel.` };
}
export function submitInterviewFeedback(id, interviewId, input, by) {
  if (!input.feedback.trim()) return { ok: false, message: "Write the interview feedback." };
  const a = applicantStore.get().find((x) => x.id === id);
  const iv = a?.interviews.find((x) => x.id === interviewId);
  if (!a || !iv) return { ok: false, message: "Interview not found." };
  // Feedback after an offer / rejection used to drag the applicant back to Finalised or Rejected while the offer lived.
  if (a.stage !== "Interviewing")
    return {
      ok: false,
      message: `${a.name} is already ${a.stage.toLowerCase()} — interview feedback can no longer change the outcome.`,
    };
  if (iv.status !== "Scheduled")
    return { ok: false, message: `Feedback for ${iv.round} was already recorded.` };
  if (input.result === "Proceed to next round" && !input.nextRound)
    return { ok: false, message: "Choose the next round." };
  const card = addScorecard(
    {
      candidateId: a.id,
      candidate: a.name,
      round: iv.round,
      assessor: by.name,
      assessedOn: today(),
      scores: input.scores,
      recommendation: input.recommendation,
      remarks: input.feedback,
    },
    input.params,
  );
  patch(id, (x) => {
    const interviews = x.interviews.map((i) =>
      i.id === interviewId
        ? {
            ...i,
            status: "Completed",
            feedback: input.feedback,
            result: input.result,
            scorecardId: card.id,
            completedOn: today(),
            completedBy: by.name,
          }
        : i,
    );
    if (input.result === "Fit for the job")
      return log(
        { ...x, interviews, stage: "Finalised", finalisedOn: today(), finalisedBy: by.name },
        by.name,
        `Fit for the job after ${iv.round} — shortlisted`,
      );
    if (input.result === "Reject")
      return log(
        { ...x, interviews, stage: "Rejected", rejectedReason: `Not selected after ${iv.round}` },
        by.name,
        `Rejected after ${iv.round}`,
      );
    return log(
      { ...x, interviews, currentRound: input.nextRound || iv.round },
      by.name,
      `${iv.round} completed — ${input.result}${input.nextRound ? ` (${input.nextRound})` : ""}`,
    );
  });
  return {
    ok: true,
    message:
      input.result === "Fit for the job"
        ? `${a.name} is shortlisted: all rounds cleared.`
        : input.result === "Reject"
          ? "Candidate rejected."
          : `Feedback saved — schedule ${input.nextRound || "the next round"}.`,
  };
}

/* ------------------------------------ Offer from a finalised candidate ------------------------------------ */
export function createOfferForApplicant(id, input, by, send) {
  const a = applicantStore.get().find((x) => x.id === id);
  if (!a) return { ok: false, message: "Candidate not found." };
  // Only a finalised candidate (or one still interviewing, for a fast-track offer) can receive an offer.
  if (a.stage !== "Finalised" && a.stage !== "Interviewing")
    return {
      ok: false,
      message: `${a.name} is ${stageLabel(a.stage).toLowerCase()} — an offer needs a shortlisted candidate.`,
    };
  if (
    input.customComponents &&
    input.customComponents.some((c) => !c.label.trim() || c.monthly < 0)
  )
    return { ok: false, message: "Salary components need a name and a non-negative amount." };
  // The edited monthly components are what the candidate signs — they must fit inside the offered CTC.
  if (
    input.customComponents &&
    input.customComponents.reduce((t, c) => t + (Number(c.monthly) || 0), 0) * 12 >
      Number(input.ctc || 0)
  )
    return {
      ok: false,
      message: "The salary components add up to more than the annual CTC — adjust them or the CTC.",
    };
  const { position, ...rest } = input;
  const job = jobPostStore.get().find((j) => j.id === a.jobId);
  const r = createOffer(
    {
      candidateId: a.id,
      candidate: a.name,
      email: a.email,
      phone: a.phone,
      position: position?.trim() || a.jobTitle,
      orgId: jobOrgId(job),
      ...rest,
    },
    by,
  );
  if (!r.ok || !r.id) return r;
  let msg = r.message;
  if (send) {
    const s = sendOffer(r.id, by);
    msg = s.message;
  }
  patch(id, (x) =>
    log(
      {
        ...x,
        stage: "Offered",
        offerId: r.id,
        // A fast-track offer closes any interview still on the calendar (it was left "Scheduled" forever).
        interviews: x.interviews.map((i) =>
          i.status === "Scheduled" ? { ...i, status: "Cancelled" } : i,
        ),
      },
      by.name,
      send ? `Offer ${r.id} sent by e-mail with candidate link` : `Offer ${r.id} drafted`,
    ),
  );
  return { ok: true, message: msg, id: r.id };
}
export const markApplicantOnboarding = (id, by) =>
  patch(id, (a) =>
    a.stage === "Onboarding"
      ? a
      : log({ ...a, stage: "Onboarding" }, by, "Welcome sent — onboarding"),
  );

/** A declined or expired offer returns the applicant from "Offered" to "Rejected" with the reason (was stuck in Offered). */
const closeOffered = (candidateId, outcome, reason) =>
  patch(candidateId, (a) =>
    a.stage === "Offered"
      ? log(
          {
            ...a,
            stage: "Rejected",
            rejectedReason:
              outcome === "Declined"
                ? `Declined the offer${reason ? `: ${reason}` : ""}`
                : "Offer expired",
          },
          "Candidate",
          outcome === "Declined"
            ? `Offer declined${reason ? ` — ${reason}` : ""}`
            : "Offer expired",
        )
      : a,
  );
onOfferDecision(closeOffered);
// The candidate page (public link) does not load this module, so a decision taken there is reconciled on the next load.
if (typeof window !== "undefined") {
  const offered = new Set(
    applicantStore
      .get()
      .filter((a) => a.stage === "Offered")
      .map((a) => a.id),
  );
  offerStore
    .get()
    .filter(
      (o) => offered.has(o.candidateId) && (o.status === "Declined" || o.status === "Expired"),
    )
    .forEach((o) => closeOffered(o.candidateId, o.status, o.declineReason));
}

/* ------------------------------------ Tenant scope ------------------------------------ */
/** Is this entity visible in the current scope (active entity, or every accessible entity in a Super Admin's group view)? */
export function useOrgScopeFilter() {
  const match = useScopeMatch();
  const scope = useScope();
  const activeOrgId = useActiveOrgId();
  // Signed in through the backend, the company id (organization_id) is not one of the demo entities in group-data,
  // so the scope has no companies and every record was filtered out — a job just created never showed up. Records
  // are stamped with the active org id when created, so match on that instead.
  if (scope.companies.length === 0) return (entity) => entity === activeOrgId;
  return (entity) => match(entity ?? HQ_ORG);
}
/** Job posts of the entity in scope — recruitment data used to be shared by every entity of every group. */
export function useScopedJobPosts() {
  const all = useJobPosts();
  const inScope = useOrgScopeFilter();
  const signedIn = useSessionStore((s) => s.isAuthenticated);
  const company = useSessionStore(companyKeyOf);
  // Signed in: only the posts read from the backend for this company (integration/useJobPostings.jsx).
  if (signedIn) return all.filter((j) => j.source === "api" && j.companyId === company);
  return all.filter((j) => inScope(j.orgId));
}
/** Company the signed-in session works in. */
export const companyKeyOf = (s) => s.scopeCompanyId || s.companyId || s.organizationId || "";
/** Applicants whose job post belongs to the entity in scope (applicants without a post fall back to the head office). */
export function useScopedApplicants() {
  const all = useApplicants();
  const jobs = useJobPosts();
  const inScope = useOrgScopeFilter();
  const mine = useScopedJobPosts();
  const signedIn = useSessionStore((s) => s.isAuthenticated);
  if (signedIn) return all.filter((a) => mine.some((j) => j.id === a.jobId));
  return all.filter((a) => inScope(jobs.find((j) => j.id === a.jobId)?.orgId));
}

/**
 * What the screens call a stage. The stored values stay as the backend has them: "Shortlisted" there means screening
 * passed, and a candidate who cleared every round ("Finalised") is the shortlisted one.
 */
const STAGE_LABELS = { Shortlisted: "Screening passed", Finalised: "Shortlisted" };
export const stageLabel = (s) => STAGE_LABELS[s] ?? s;

export const stageTone = (s) =>
  s === "Finalised" || s === "Offered" || s === "Onboarding" || s === "Onboarded"
    ? "border-primary/30 bg-primary/10 text-primary"
    : s === "Rejected"
      ? "border-destructive/30 text-destructive"
      : s === "Applied"
        ? "border-border bg-muted text-muted-foreground"
        : "border-gold/40 bg-gold/15 text-gold";
export const ROUNDS = ["HR Screening", "Technical 1", "Technical 2", "Managerial", "HR / Final"];
