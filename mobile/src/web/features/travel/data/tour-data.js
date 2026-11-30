/* eslint-disable */
// Copied from hrms-frontenddev/src/features/travel/data/tour-data.js by scripts/sync-web-logic.js. Do not edit here.
import '@/web/setup';
// ---------------------------------------------------------------------------
// Tours (Travel Management) — organisation-scoped, UI-only store.
//
// One shared set of tour records powers every view: the employee's own "My
// Tours" screen, the admin-facing "All Tours" list, and the HOD → HR →
// Finance approval queue — same pattern as Assets and Exit. Approval order is
// employee requests require HR then Finance, while HR-created assignments require Finance then HR dispatch.
// ---------------------------------------------------------------------------
import { createPersistentStore } from "@/web/lib/persist";
import { useEffect } from "react";
import { ORGANIZATION, can, userById } from "@/web/features/auth/data/auth-session";
import { roleStore } from "@/web/features/auth/data/rbac-store";
import { useSessionStore } from "@/web/features/auth/data/session-store";
import { pushAlert } from "@/web/features/communications/data/employee-alerts";
import {
  buildChain,
  decideChain,
  chainStatus,
  canActOn,
  currentStep,
  isBarredFromChain,
} from "@/web/features/administration/data/approval-chain";
import { leaveApplicationStore } from "@/web/features/leave/data/leave-data";
import { lockedMonthsIn } from "@/web/features/attendance/data/attendance-pattern";

/**
 * @typedef {"Road" | "Rail" | "Air" | "Own Vehicle" | "Site Transport"} TourMode
 */
/**
 * @typedef {"Draft" | "Pending Approval" | "Approved" | "Rejected" | "Completed" | "Closed"} TourStatus
 */

/**
 * @typedef {Object} TourRequest
 * @property {string} id
 * @property {string} orgId
 * @property {string} employeeId
 * @property {string} employeeName
 * @property {string} purpose
 * @property {string} destination
 * @property {string} startDate
 * @property {string} endDate
 * @property {TourMode} mode
 * @property {number} estimatedCost
 * @property {"company_direct" | "advance" | "employee_reimbursement"} [paymentMethod]
 * @property {string} costCentre
 * @property {ApprovalStep[]} chain
 * @property {TourStatus} status
 * @property {string} raisedOn
 * @property {string} [outcome] - Filled in once the tour is actually completed.
 * @property {{ name: string, url: string }[]} [proofDocuments]
 * @property {string} [outcomeSubmittedOn]
 * @property {TourOutcomes} [outcomes] - Item 32 — Tour Outcomes: revenue generated / saved vs the tour's cost and the target set at approval.
 * @property {TourExpense[]} [expenses] - Item 24 — actual expenses booked against the tour; petty cash encashment = approved expenses − advance.
 * @property {number} [advancePaid]
 * @property {{ amount: number, claimId: string, on: string }} [encashment]
 * @property {{ name: string, on: string, note: string }} [assignedBy] - HR-created & assigned tours
 * @property {{ id: string, name: string }[]} [travellers]
 * @property {string} [client]
 * @property {string} [project]
 * @property {string} [itinerary]
 * @property {string} [accommodation]
 * @property {string} [bookingRefs]
 * @property {TourBill[]} [bills] - Bills attached for reimbursement and financial audit (independent of expense lines).
 */
/**
 * @typedef {Object} TourBill
 * @property {string} id
 * @property {string} name
 * @property {string} vendor
 * @property {string} invoiceNo
 * @property {TourExpense["head"]} category
 * @property {number} amount
 * @property {number} gst
 * @property {string} date
 * @property {"Employee" | "Company card" | "Advance" | "Vendor invoice"} paidBy
 * @property {string} file
 * @property {string} uploadedBy
 * @property {string} uploadedOn
 * @property {string} [linkedExpenseId]
 * @property {string} note
 */
/**
 * @typedef {Object} TourOutcomes
 * @property {number} revenueGenerated
 * @property {number} revenueSaved
 * @property {number} targetRevenue
 * @property {number} targetSavings
 * @property {number} dealsClosed
 * @property {number} leads
 * @property {string} notes
 */
/**
 * @typedef {Object} TourExpense
 * @property {string} id
 * @property {"Travel" | "Lodging" | "Food" | "Local conveyance" | "Client entertainment" | "Other"} head
 * @property {number} amount
 * @property {string} date
 * @property {string} receipt
 * @property {boolean} approved
 * @property {string} [vendor]
 * @property {string} [invoiceNo]
 * @property {"Employee" | "Company card" | "Advance"} [paidBy]
 * @property {string} [note]
 * @property {string} [addedBy]
 */

const ORG = ORGANIZATION.id;
/** Local calendar date — `toISOString()` is UTC and stamps yesterday before 05:30 IST. */
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
/** Next id from the highest existing number — `length + 1` re-issued an existing id after a tour was withdrawn. */
const nextTourId = () => {
  const max = tourStore
    .get()
    .reduce((m, t) => Math.max(m, Number(t.id.replace(/\D/g, "")) || 0), 0);
  return `TUR-${String(max + 1).padStart(3, "0")}`;
};

/** Fixed approval order per the client's confirmed flow — do not reorder. */
export const TOUR_CHAIN_ROLES = ["HR", "CFO"];

const seedTour = (
  id,
  employeeId,
  purpose,
  destination,
  startDate,
  endDate,
  mode,
  estimatedCost,
  costCentre,
  raisedOn,
  overrides,
) => {
  const emp = userById(employeeId);
  // Seeded tours that are already past approval carry an approved chain (they used to show "HOD · Pending" on a
  // completed / closed tour).
  const decided = overrides?.status && overrides.status !== "Pending Approval";
  const chain = buildChain(employeeId, [...TOUR_CHAIN_ROLES]).map((s) =>
    decided && s.status === "Pending" ? { ...s, status: "Approved", actedOn: raisedOn } : s,
  );
  return {
    id,
    orgId: emp?.orgId ?? ORG,
    employeeId,
    employeeName: emp?.name ?? employeeId,
    purpose,
    destination,
    startDate,
    endDate,
    mode,
    estimatedCost,
    costCentre,
    chain,
    status: "Pending Approval",
    raisedOn,
    ...overrides,
  };
};

export const TOURS_SEED = [
  seedTour(
    "TUR-001",
    "SRN-0007",
    "Client site visit — quarterly SLA review and equipment audit.",
    "Seereon SAP Practice, Rajasthan",
    "2026-08-18",
    "2026-08-21",
    "Road",
    32000,
    "CC-1005",
    "2026-08-05",
  ),
  seedTour(
    "TUR-002",
    "SRN-0015",
    "AWS production console access review with the client's IT security team.",
    "Seereon Cloud Services, Jharkhand",
    "2026-07-10",
    "2026-07-12",
    "Air",
    48500,
    "CC-1005",
    "2026-06-28",
    {
      status: "Completed",
      outcome:
        "Completed access review; rotated 3 stale IAM keys and documented the new on-call escalation path with client IT.",
      outcomeSubmittedOn: "2026-07-14",
      proofDocuments: [
        { name: "flight-e-ticket.pdf", url: "#" },
        { name: "visit-report.pdf", url: "#" },
      ],
      outcomes: {
        revenueGenerated: 0,
        revenueSaved: 640000,
        targetRevenue: 0,
        targetSavings: 500000,
        dealsClosed: 0,
        leads: 1,
        notes:
          "Avoided a security-audit penalty clause; extension of the managed-services SOW discussed.",
      },
      advancePaid: 30000,
      expenses: [
        {
          id: "TX-01",
          head: "Travel",
          amount: 21400,
          date: "2026-07-10",
          receipt: "flight-e-ticket.pdf",
          approved: true,
        },
        {
          id: "TX-02",
          head: "Lodging",
          amount: 14200,
          date: "2026-07-12",
          receipt: "hotel-invoice.pdf",
          approved: true,
        },
        {
          id: "TX-03",
          head: "Food",
          amount: 3600,
          date: "2026-07-12",
          receipt: "meals.pdf",
          approved: true,
        },
        {
          id: "TX-04",
          head: "Local conveyance",
          amount: 2900,
          date: "2026-07-12",
          receipt: "cab.pdf",
          approved: false,
        },
      ],
    },
  ),
  seedTour(
    "TUR-003",
    "SRN-0006",
    "Annual budgeting workshop with the group's finance leadership.",
    "Bhubaneswar HQ",
    "2026-06-02",
    "2026-06-03",
    "Air",
    21000,
    "CC-1001",
    "2026-05-20",
    {
      status: "Closed",
      outcome:
        "Aligned FY27 budget assumptions across all four group entities; minutes shared with CFO office.",
      outcomeSubmittedOn: "2026-06-05",
      proofDocuments: [{ name: "workshop-minutes.pdf", url: "#" }],
      outcomes: {
        revenueGenerated: 1850000,
        revenueSaved: 220000,
        targetRevenue: 1500000,
        targetSavings: 200000,
        dealsClosed: 1,
        leads: 2,
        notes:
          "Semtech data-platform extension signed (₹18.5 L); consolidated AMC saved ₹2.2 L/yr.",
      },
      advancePaid: 20000,
      expenses: [
        {
          id: "TX-01",
          head: "Travel",
          amount: 15800,
          date: "2026-06-02",
          receipt: "flight.pdf",
          approved: true,
        },
        {
          id: "TX-02",
          head: "Lodging",
          amount: 6200,
          date: "2026-06-03",
          receipt: "hotel.pdf",
          approved: true,
        },
      ],
      encashment: { amount: 2000, claimId: "RMB-0042", on: "2026-06-08" },
    },
  ),
];

export const tourStore = createPersistentStore("seereon.tours.v2", TOURS_SEED);

const normalizedRoleName = (value) => String(value ?? "").trim().toLowerCase();
const assignedRoleApprover = (roleName, employeeId) => {
  const employee = userById(employeeId);
  const role = roleStore.get().find((item) => item.status === "Active" && normalizedRoleName(item.name) === normalizedRoleName(roleName));
  if (!role) return null;
  const assigned = Object.entries(role.assignedUsers ?? {})
    .filter(([, branches]) => Array.isArray(branches) && branches.length)
    .map(([id]) => userById(id))
    .filter((user) => user && user.orgId === employee?.orgId);
  return assigned.find((user) => user.id !== employeeId) ?? null;
};
const userHasAssignedWorkflowRole = (userId, roleNames) => roleStore.get().some((role) =>
  role.status === "Active" && roleNames.some((name) => normalizedRoleName(name) === normalizedRoleName(role.name)) &&
  Array.isArray(role.assignedUsers?.[userId]) && role.assignedUsers[userId].length > 0,
);

const buildTravelChain = (employeeId, roleNames) =>
  roleNames.map((role) => {
    const approver = assignedRoleApprover(role, employeeId);
    return { role, label: role, approverId: approver?.id ?? null, approverName: approver?.name ?? null, status: "Pending", requesterId: employeeId };
  });

/** Replace the old default HR/CFO approvers on untouched pending requests with the currently assigned workflow roles. */
function migratePendingTourApprovers(rows) {
  let changed = false;
  const migrated = rows.map((tour) => {
    if (tour.status !== "Pending Approval" || (tour.chain ?? []).some((step) => step.status !== "Pending")) return tour;
    const hasLegacySteps = tour.chain?.some((step) => step.role === "HR" || step.role === "CFO");
    if (!hasLegacySteps) return tour;
    const chain = buildTravelChain(tour.employeeId, ["HR Manager", "Finance Manager"]);
    if (JSON.stringify(chain) === JSON.stringify(tour.chain)) return tour;
    changed = true;
    return { ...tour, chain };
  });
  return changed ? migrated : rows;
}

export const useTours = () => {
  const tours = tourStore.use();
  useEffect(() => {
    const current = tourStore.get();
    const migrated = migratePendingTourApprovers(current);
    if (migrated !== current) tourStore.set(migrated);
  }, [tours]);
  return tours;
};

/** Tours the employee travels on — as the requester / primary traveller or as an assigned co-traveller. */
export function useMyTours(employeeId) {
  const tours = useTours();
  return tours.filter(
    (t) => t.employeeId === employeeId || (t.travellers ?? []).some((x) => x.id === employeeId),
  );
}

/** Alert whoever the chain is now waiting on. */
function notifyCurrentApprover(t) {
  const step = currentStep(t.chain);
  if (step?.approverId)
    pushAlert({
      empId: step.approverId,
      kind: "general",
      to: "/org/tours",
      title: `Tour ${t.id} awaiting your approval (${step.label})`,
      body: `${t.employeeName} · ${t.destination} · ${t.startDate} → ${t.endDate} · est. ₹${t.estimatedCost.toLocaleString("en-IN")}.`,
    });
}

function notifyHrDispatch(t) {
  const hrApprover = assignedRoleApprover("HR Manager", t.employeeId);
  const hr = hrApprover ? { approverId: hrApprover.id } : buildChain(t.employeeId, ["HR"]).find((step) => step.approverId);
  if (hr?.approverId) pushAlert({
    empId: hr.approverId,
    kind: "general",
    to: "/org/tours",
    title: `Tour ${t.id} ready to send to employee`,
    body: `${t.employeeName} · ${t.destination} · Finance approved. Review and send the assignment to the employee.`,
  });
}

/**
 * @typedef {Object} TourInput
 * @property {string} employeeId
 * @property {string} purpose
 * @property {string} destination
 * @property {string} startDate
 * @property {string} endDate
 * @property {TourMode} mode
 * @property {number} estimatedCost
 * @property {string} costCentre
 */

/** Validation shared by the request form and `submitTour`. Returns the first problem or null. */
export function validateTourInput(input) {
  if (!input.purpose.trim() || !input.destination.trim())
    return "Purpose and destination are required.";
  if (!input.startDate || !input.endDate) return "Start and end dates are required.";
  if (input.endDate < input.startDate) return "The tour end date cannot be before its start date.";
  if (!(input.estimatedCost > 0)) return "Estimated cost must be greater than zero.";
  return null;
}

/* ----------------------------- submit ------------------------------ */

/** Statuses of a tour that still occupies the traveller's calendar. */
const LIVE_TOUR = new Set(["Pending Approval", "Pending HR Dispatch", "Approved", "Completed", "Closed"]);

/**
 * Calendar clash for a traveller: another live tour (as requester or co-traveller) or an approved / pending leave
 * request in the same dates. Returns a message or null.
 */
export function tourClashFor(employeeId, startDate, endDate, exceptId) {
  const tour = tourStore
    .get()
    .find(
      (t) =>
        t.id !== exceptId &&
        LIVE_TOUR.has(t.status) &&
        (t.employeeId === employeeId || (t.travellers ?? []).some((x) => x.id === employeeId)) &&
        t.startDate <= endDate &&
        t.endDate >= startDate,
    );
  if (tour) return `Overlaps with tour ${tour.id} (${tour.startDate} → ${tour.endDate}).`;
  const leave = leaveApplicationStore
    .get()
    .find(
      (l) =>
        l.empId === employeeId &&
        (l.status === "Approved" || l.status === "Pending") &&
        l.leaveType !== "Travel Leave (on tour)" &&
        l.leaveType !== "Outdoor Duty" &&
        l.from <= endDate &&
        l.to >= startDate,
    );
  if (leave)
    return `Overlaps with leave ${leave.id} (${leave.from} → ${leave.to}, ${leave.status.toLowerCase()}).`;
  return null;
}

export function submitTour(input) {
  const problem = validateTourInput(input);
  if (problem) throw new Error(problem);
  const clash = tourClashFor(input.employeeId, input.startDate, input.endDate);
  if (clash) throw new Error(clash);
  const emp = userById(input.employeeId);
  const chain = buildTravelChain(input.employeeId, ["HR Manager", "Finance Manager"]);
  const row = {
    id: nextTourId(),
    orgId: emp?.orgId ?? ORG,
    employeeId: input.employeeId,
    employeeName: emp?.name ?? input.employeeId,
    purpose: input.purpose,
    destination: input.destination,
    startDate: input.startDate,
    endDate: input.endDate,
    mode: input.mode,
    estimatedCost: input.estimatedCost,
    paymentMethod: input.paymentMethod ?? "employee_reimbursement",
    costCentre: input.costCentre,
    expenses: (input.expenses ?? []).map((expense, index) => ({
      ...expense,
      id: `TX-${String(index + 1).padStart(2, "0")}`,
      approved: false,
      rejected: false,
      hrVerified: false,
      reviewStatus: "Pending HR",
      reviewHistory: [],
    })),
    chain,
    // A chain with no approver left (every role vacant / self) is already cleared — it must not sit pending forever.
    status: chainStatus(chain) === "Approved" ? "Pending HR Dispatch" : "Pending Approval",
    raisedOn: today(),
  };
  tourStore.set((p) => [row, ...p]);
  if (row.status === "Pending HR Dispatch") notifyHrDispatch(row);
  else notifyCurrentApprover(row);
  return row;
}

/** Withdraw a request that no approver has acted on yet. */
export const withdrawTour = (id) =>
  tourStore.set((p) =>
    p.filter(
      (t) =>
        !(
          t.id === id &&
          t.status === "Pending Approval" &&
          t.chain.every((s) => s.status !== "Approved" && s.status !== "Rejected")
        ),
    ),
  );

/** HR/Admin assignments go to Finance first, then wait for HR to dispatch to the employee. */
export function createAndAssignTour(input, by) {
  const emp = userById(input.employeeId);
  if (!emp) return { ok: false, message: "Choose an employee." };
  if (!input.destination.trim() || !input.startDate || !input.endDate || !input.purpose.trim())
    return { ok: false, message: "Destination, dates and purpose are required." };
  if (input.endDate < input.startDate)
    return { ok: false, message: "The tour end date cannot be before its start date." };
  if (!["company_direct", "advance", "employee_reimbursement"].includes(input.paymentMethod ?? "employee_reimbursement"))
    return { ok: false, message: "Choose a valid travel payment arrangement." };
  if (input.estimatedCost < 0 || input.advancePaid < 0)
    return { ok: false, message: "Estimated cost and advance cannot be negative." };
  if (input.paymentMethod === "advance" && !(input.advancePaid > 0))
    return { ok: false, message: "Enter the travel advance amount." };
  for (const id of [emp.id, ...(input.travellers ?? [])]) {
    const clash = tourClashFor(id, input.startDate, input.endDate);
    if (clash) return { ok: false, message: `${userById(id)?.name ?? id}: ${clash}` };
  }
  const chain = buildTravelChain(input.employeeId, ["Finance Manager"]);
  const row = {
    id: nextTourId(),
    orgId: emp.orgId ?? ORG,
    employeeId: emp.id,
    employeeName: emp.name,
    purpose: input.purpose,
    destination: input.destination,
    startDate: input.startDate,
    endDate: input.endDate,
    mode: input.mode,
    estimatedCost: input.estimatedCost,
    paymentMethod: input.paymentMethod ?? "employee_reimbursement",
    costCentre: input.costCentre,
    chain,
    status: chainStatus(chain) === "Approved" ? "Pending HR Dispatch" : "Pending Approval",
    raisedOn: today(),
    advancePaid: input.advancePaid || undefined,
    assignedBy: { name: by.name, on: today(), note: input.note },
    travellers: (input.travellers ?? []).map((id) => ({ id, name: userById(id)?.name ?? id })),
    client: input.client,
    project: input.project,
    itinerary: input.itinerary,
    accommodation: input.accommodation,
    bookingRefs: input.bookingRefs,
    vendor: input.vendor,
    expenses: [],
    bills: [],
  };
  tourStore.set((p) => [row, ...p]);
  if (row.status === "Pending HR Dispatch") notifyHrDispatch(row);
  else notifyCurrentApprover(row);
  return {
    ok: true,
    message: `${row.id} sent to Finance for approval before HR sends it to ${emp.name}.`,
    id: row.id,
  };
}
export const setTourAdvance = (id, amount) =>
  tourStore.set((p) => p.map((t) => (t.id === id && !t.settlement && !t.encashment ? { ...t, advancePaid: amount } : t)));

/** Record one final tour settlement. The stored settlement is idempotency protection for the UI workflow. */
export function recordTourSettlement(id, { amount, direction, channel, reference, by }) {
  const tour = tourStore.get().find((item) => item.id === id);
  if (!tour) return { ok: false, message: "Tour not found." };
  if (tour.settlement || tour.encashment) return { ok: false, message: "This tour already has a settlement record." };
  if (tour.status !== "Completed") return { ok: false, message: "Settle expenses after the tour is completed." };
  if ((tour.expenses ?? []).some((expense) => !expense.approved && !expense.rejected)) return { ok: false, message: "Complete HR and Finance review for every expense before settlement." };
  if (!(Number(amount) > 0)) return { ok: false, message: "There is no settlement amount to record." };
  if (channel === "bank" && !String(reference ?? "").trim()) return { ok: false, message: "Enter the bank transfer reference." };
  const settlement = {
    amount: Number(amount),
    direction,
    channel,
    reference: String(reference ?? "").trim(),
    by,
    on: today(),
  };
  tourStore.set((items) => items.map((item) => item.id === id && !item.settlement && !item.encashment
    ? { ...item, settlement, settlementHistory: [...(item.settlementHistory ?? []), settlement] }
    : item));
  const hrStep = tour.chain.find((step) => ["HR", "HR Manager"].includes(step.role) && step.approverId);
  if (hrStep?.approverId) pushAlert({
    empId: hrStep.approverId,
    kind: "general",
    to: "/org/tours",
    title: `Travel reimbursement paid · ${tour.id}`,
    body: `${tour.employeeName} · ${tour.destination} · ${direction === "refund" ? "Refund" : "Reimbursement"} ${Number(amount).toLocaleString("en-IN", { style: "currency", currency: "INR" })} recorded by Finance via ${channel}.`,
  });
  pushAlert({
    empId: tour.employeeId,
    kind: "general",
    to: "/emp/tours",
    title: `Travel payment recorded · ${tour.id}`,
    body: `${direction === "refund" ? "Refund" : "Reimbursement"} ${Number(amount).toLocaleString("en-IN", { style: "currency", currency: "INR" })} recorded via ${channel}${reference ? ` · Ref ${reference}` : ""}.`,
  });
  return { ok: true, message: "Settlement recorded." };
}
export function addTourBill(id, b) {
  // Highest serial + 1: bills can be removed, so `length + 1` re-issued an existing bill id.
  const serial = (t) =>
    (t.bills ?? []).reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, "")) || 0), 0) + 1;
  tourStore.set((p) =>
    p.map((t) =>
      t.id === id && !t.settlement
        ? {
            ...t,
            bills: [
              ...(t.bills ?? []),
              { ...b, id: `BL-${String(serial(t)).padStart(2, "0")}`, uploadedOn: today() },
            ],
          }
        : t,
    ),
  );
}
export const removeTourBill = (id, billId) =>
  tourStore.set((p) =>
    p.map((t) =>
      t.id === id && !t.settlement ? { ...t, bills: (t.bills ?? []).filter((b) => b.id !== billId) } : t,
    ),
  );
/** Bill → expense line in one step (for reimbursement). */
export function addBillAsExpense(id, billId, by) {
  const t = tourStore.get().find((x) => x.id === id);
  if (t?.settlement) return;
  const b = t?.bills?.find((x) => x.id === billId);
  if (!t || !b) return;
  if (b.linkedExpenseId) return;
  const before = new Set((t.expenses ?? []).map((x) => x.id));
  addTourExpense(id, {
    head: b.category,
    amount: b.amount,
    date: b.date,
    receipt: b.file,
    vendor: b.vendor,
    invoiceNo: b.invoiceNo,
    paidBy: b.paidBy === "Vendor invoice" ? "Company card" : b.paidBy,
    note: b.note,
    addedBy: by,
  });
  // Link to the expense line that was actually created (none when the tour is closed / already encashed).
  const created = (tourStore.get().find((x) => x.id === id)?.expenses ?? []).find(
    (x) => !before.has(x.id),
  );
  if (!created) return;
  tourStore.set((p) =>
    p.map((x) =>
      x.id === id
        ? {
            ...x,
            bills: (x.bills ?? []).map((y) =>
              y.id === billId ? { ...y, linkedExpenseId: created.id } : y,
            ),
          }
        : x,
    ),
  );
}

/* ----------------------------- approvals ---------------------------- */

/**
 * Who may act on the current step: the resolved approver, an override role (SuperAdmin / Admin / CEO / CHRO), or —
 * for the HR and Finance steps — any user of the tour's entity holding `tour.hr.decide` / `tour.finance.decide`. The
 * HR step used to be pinned to the first HR user found, so the entity's other HR executives could never clear it.
 */
export function canDecideTour(t, user) {
  if (t.status !== "Pending Approval" || t.employeeId === user.id) return false;
  const step = currentStep(t.chain);
  if (!step) return false;
  // One person may not clear two steps in the same request (HR and Finance remain separate approvals).
  if (isBarredFromChain(t.chain, user.id, t.employeeId)) return false;
  if (canActOn(t.chain, user.id, user.role, t.employeeId)) return true;
  if (user.orgId !== t.orgId) return false;
  const session = useSessionStore.getState();
  const sessionRoles = session.userId === user.id ? session.roles ?? [] : [];
  const hasSessionRole = (names) => sessionRoles.some((role) => names.some((name) => normalizedRoleName(name) === normalizedRoleName(typeof role === "string" ? role : role?.name)));
  if (step.role === "HR" || step.role === "HR Manager")
    return can(user.role, "tour.hr.decide") || userHasAssignedWorkflowRole(user.id, ["HR Manager"]) || hasSessionRole(["HR Manager"]);
  if (step.role === "CFO" || step.role === "Finance Manager")
    return can(user.role, "tour.finance.decide") || userHasAssignedWorkflowRole(user.id, ["Finance Manager"]) || hasSessionRole(["Finance Manager"]);
  return false;
}

/** Employee requests pass HR then Finance; HR-created assignments pass Finance then HR dispatch. */
export function decideTour(id, userId, decision, note) {
  const t = tourStore.get().find((x) => x.id === id);
  const actor = userById(userId);
  if (!t) return { ok: false, message: "Tour not found." };
  if (t.status !== "Pending Approval")
    return { ok: false, message: `Tour is already ${t.status.toLowerCase()}.` };
  // Only the current step's approver (or an override role) may decide — the lib used to accept any caller.
  if (t.employeeId === userId) return { ok: false, message: "You cannot approve your own tour." };
  if (!actor || !canDecideTour(t, actor))
    return { ok: false, message: "This tour is not awaiting your approval." };
  // Approved tour days are on-duty days in the attendance register — not in a month already locked for payroll.
  if (decision === "Approved") {
    const locked = lockedMonthsIn(t.startDate, t.endDate, t.orgId);
    if (locked.length)
      return {
        ok: false,
        message: `Attendance for ${locked.join(", ")} is locked for payroll — unlock it before approving this tour.`,
      };
  }
  const chain = decideChain(t.chain, userId, decision, note, t.employeeId);
  if (chain === t.chain)
    return {
      ok: false,
      message: "You already acted on this tour — the next step needs a different approver.",
    };
  const stage = chainStatus(chain);
  const status = stage === "Rejected" ? "Rejected" : stage === "Pending" ? "Pending Approval" : t.assignedBy ? "Pending HR Dispatch" : "Approved";
  const next = { ...t, chain, status };
  tourStore.set((p) => p.map((x) => (x.id === id ? next : x)));
  if (status === "Pending Approval") notifyCurrentApprover(next);
  else if (status === "Pending HR Dispatch") notifyHrDispatch(next);
  else pushAlert({
    empId: t.employeeId,
    kind: "general",
    to: "/emp/tours",
    title: `Tour request approved · ${t.id}`,
    body: `${t.destination} · ${t.startDate} → ${t.endDate}. Your request has been approved. Submit expense bills after travel for reimbursement.`,
  });
  return {
    ok: true,
    message:
      status === "Pending Approval"
        ? `Approved — now with ${currentStep(chain)?.label ?? "next approver"}`
        : status === "Rejected"
          ? `Tour rejected${note ? `: ${note}` : "."}`
          : status === "Pending HR Dispatch"
            ? "Finance approved. HR must send the tour to the employee."
            : "Tour approved. The employee can now submit expenses after travel.",
  };
}

/** HR sends the approved tour assignment to the employee and creates the employee portal notification. */
export function dispatchTourToEmployee(id, by) {
  const tour = tourStore.get().find((item) => item.id === id);
  if (!tour) return { ok: false, message: "Tour not found." };
  if (tour.status !== "Pending HR Dispatch") return { ok: false, message: "This tour is not awaiting HR dispatch." };
  const session = useSessionStore.getState();
  const hasSessionHrRole = session.userId === by?.id && (session.roles ?? []).some((role) => normalizedRoleName(typeof role === "string" ? role : role?.name) === "hr manager");
  if (!by || by.orgId !== tour.orgId || (!can(by.role, "tour.hr.decide") && !userHasAssignedWorkflowRole(by.id, ["HR Manager"]) && !hasSessionHrRole))
    return { ok: false, message: "Only HR for this organization can send the tour to the employee." };
  const next = { ...tour, status: "Approved", dispatchedOn: today(), dispatchedBy: by.name };
  tourStore.set((items) => items.map((item) => item.id === id ? next : item));
  [tour.employeeId, ...(tour.travellers ?? []).map((traveller) => traveller.id)].forEach((empId) => pushAlert({
    empId,
    kind: "general",
    to: "/emp/tours",
    title: `Tour assigned: ${tour.destination}`,
    body: `${tour.startDate} → ${tour.endDate} · ${tour.mode} · ${tour.purpose}${tour.advancePaid ? ` · advance ₹${tour.advancePaid.toLocaleString("en-IN")}` : ""}. Approved by Finance and sent by ${by.name}.`,
  }));
  return { ok: true, message: `Tour ${id} sent to ${tour.employeeName}.` };
}

/* ----------------------------- outcome ------------------------------ */

export function submitTourOutcome(id, outcome, proofDocuments) {
  tourStore.set((p) =>
    p.map((t) =>
      t.id === id
        ? {
            ...t,
            status: "Completed",
            outcome,
            proofDocuments,
            outcomeSubmittedOn: today(),
          }
        : t,
    ),
  );
}

export function submitTourOutcomes(id, o) {
  tourStore.set((p) => p.map((t) => (t.id === id ? { ...t, outcomes: o } : t)));
}
export function addTourExpense(id, e) {
  if (!(e.amount > 0)) return;
  tourStore.set((p) =>
    p.map((t) =>
      t.id === id && t.status !== "Closed" && !t.encashment && !t.settlement
        ? {
            ...t,
            expenses: [
              ...(t.expenses ?? []),
              {
                ...e,
                id: `TX-${String((t.expenses ?? []).reduce((m, x) => Math.max(m, Number(x.id.replace(/\D/g, "")) || 0), 0) + 1).padStart(2, "0")}`,
                approved: false,
                rejected: false,
                hrVerified: false,
                reviewStatus: "Pending HR",
                reviewHistory: [],
              },
            ],
          }
        : t,
    ),
  );
}
/** HR verifies each receipt before Finance makes the final reimbursement decision. */
export function reviewTourExpense(id, expId, { stage, decision, reviewer, reason = "" }) {
  const tour = tourStore.get().find((item) => item.id === id);
  const expense = tour?.expenses?.find((item) => item.id === expId);
  if (!tour || !expense) return { ok: false, message: "Expense not found." };
  if (tour.encashment || tour.settlement || tour.status === "Closed") return { ok: false, message: "This tour is locked for expense review." };
  if (expense.approved || expense.rejected) return { ok: false, message: "This expense already has a final decision." };
  if (stage === "hr" && expense.hrVerified) return { ok: false, message: "HR already verified this expense." };
  if (stage === "finance" && !expense.hrVerified) return { ok: false, message: "HR verification is required before Finance review." };
  if ((stage === "hr" && !["verify", "reject"].includes(decision)) || (stage === "finance" && !["approve", "reject"].includes(decision)) || !["hr", "finance"].includes(stage))
    return { ok: false, message: "That decision is not available at this review stage." };
  if (!["verify", "approve", "reject"].includes(decision)) return { ok: false, message: "Choose a valid review decision." };
  if (decision === "reject" && !reason.trim()) return { ok: false, message: "Enter a reason for rejecting this expense." };
  const action = { stage, decision, reviewer, reason: reason.trim(), on: today() };
  tourStore.set((items) => items.map((item) => item.id !== id ? item : {
    ...item,
    expenses: item.expenses.map((line) => line.id !== expId ? line : {
      ...line,
      hrVerified: line.hrVerified || (stage === "hr" && decision === "verify"),
      approved: stage === "finance" && decision === "approve",
      rejected: decision === "reject",
      reviewStatus: decision === "reject" ? "Rejected" : stage === "hr" ? "Pending Finance" : "Approved",
      reviewHistory: [...(line.reviewHistory ?? []), action],
    }),
  }));
  return { ok: true, message: decision === "verify" ? "Expense verified and sent to Finance." : decision === "approve" ? "Reimbursement approved." : "Expense rejected." };
}
export function approveTourExpense(id, expId, approved) {
  tourStore.set((p) =>
    p.map((t) =>
      // Once encashed (or closed) the approved total is final — approving more would change the encashable amount
      // after the petty cash claim was raised.
      t.id === id && !t.encashment && !t.settlement && t.status !== "Closed"
        ? {
            ...t,
            expenses: (t.expenses ?? []).map((e) => (e.id === expId ? { ...e, approved } : e)),
          }
        : t,
    ),
  );
}
export const tourExpenseTotals = (t) => {
  const all = (t.expenses ?? []).reduce((s, e) => s + e.amount, 0);
  const approved = (t.expenses ?? []).filter((e) => e.approved).reduce((s, e) => s + e.amount, 0);
  const employeeApproved = (t.expenses ?? []).filter((e) => e.approved && (e.paidBy ?? "Employee") === "Employee").reduce((s, e) => s + e.amount, 0);
  const advanceUsed = (t.expenses ?? []).filter((e) => e.approved && e.paidBy === "Advance").reduce((s, e) => s + e.amount, 0);
  const companyPaid = (t.expenses ?? []).filter((e) => e.approved && ["Company card", "Vendor invoice"].includes(e.paidBy)).reduce((s, e) => s + e.amount, 0);
  const advance = t.advancePaid ?? 0;
  const unusedAdvance = Math.max(advance - advanceUsed, 0);
  return {
    all,
    approved,
    companyPaid,
    employeeApproved,
    advanceUsed,
    unusedAdvance,
    advance,
    encashable: Math.max(employeeApproved - unusedAdvance, 0),
    refundable: Math.max(unusedAdvance - employeeApproved, 0),
  };
};
export const markEncashed = (id, amount, claimId) =>
  tourStore.set((p) =>
    p.map((t) => (t.id === id && !t.settlement && !t.encashment ? { ...t, encashment: { amount, claimId, on: today() } } : t)),
  );
export const tourRoi = (t) => {
  const cost = tourExpenseTotals(t).approved || t.estimatedCost;
  const gain = (t.outcomes?.revenueGenerated ?? 0) + (t.outcomes?.revenueSaved ?? 0);
  return { cost, gain, roi: cost ? +(((gain - cost) / cost) * 100).toFixed(0) : 0 };
};

export const closeTour = (id) =>
  tourStore.set((p) => p.map((t) => (t.id === id ? { ...t, status: "Closed" } : t)));

/* ----------------------------- selectors ----------------------------- */

export const TOUR_MODES = ["Road", "Rail", "Air", "Own Vehicle", "Site Transport"];
