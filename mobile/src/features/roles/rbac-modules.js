/**
 * Module -> submodule -> screen tree of the Permission Matrix. Copy of RBAC_MODULES in the web app
 * (hrms-frontenddev/src/features/auth/data/rbac.js): keep the two in step. It is sent as screen_catalog when a
 * role is saved, so the backend can register screens it has not seen yet.
 */
export const RBAC_MODULES = [
  {
    key: "overview",
    name: "Overview",
    submodules: [
      {
        key: "home",
        name: "Dashboards",
        screens: [
          { key: "org-dashboard", name: "Organization Dashboard" },
          { key: "reports", name: "Reports" },
        ],
      },
    ],
  },
  {
    key: "employee",
    name: "Employee Management",
    submodules: [
      {
        key: "directory",
        name: "Directory",
        screens: [
          { key: "all-employees", name: "All Employees" },
          { key: "employee-profile", name: "Employee Profile" },
          { key: "add-employee", name: "Add Employee" },
        ],
      },
      {
        key: "movements",
        name: "Movements",
        screens: [
          { key: "promotions", name: "Promotions" },
          { key: "transfers", name: "Transfers" },
          { key: "resignations", name: "Resignations" },
          { key: "terminations", name: "Terminations" },
        ],
      },
      {
        key: "cases",
        name: "Cases",
        screens: [
          { key: "warnings", name: "Warnings" },
          { key: "complaints", name: "Complaints" },
          { key: "referrals", name: "Referrals" },
        ],
      },
      {
        key: "documents",
        name: "Documents",
        screens: [
          { key: "employee-docs", name: "Employee Documents" },
          { key: "letters", name: "Letters & Templates" },
          { key: "insurance", name: "Employee Insurance" },
        ],
      },
    ],
  },
  {
    key: "attendance",
    name: "Attendance",
    submodules: [
      {
        key: "daily",
        name: "Daily Attendance",
        screens: [
          { key: "attendance-log", name: "Attendance Log" },
          { key: "regularization", name: "Regularization Requests" },
          { key: "work-hours", name: "Work Hours & Overtime" },
          { key: "penalties", name: "Penalty Configuration" },
        ],
      },
      {
        key: "shifts",
        name: "Shifts & Roster",
        screens: [
          { key: "shift-master", name: "Shift Master" },
          { key: "roster", name: "Roster Planner" },
        ],
      },
    ],
  },
  {
    key: "leave",
    name: "Leave Management",
    submodules: [
      {
        key: "requests",
        name: "Requests",
        screens: [
          { key: "leave-requests", name: "Leave Requests" },
          { key: "leave-approvals", name: "Leave Approvals" },
          { key: "leave-balance", name: "Leave Balance" },
        ],
      },
      {
        key: "config",
        name: "Configuration",
        screens: [
          { key: "leave-types", name: "Leave Types" },
          { key: "holiday-calendar", name: "Holiday Calendar" },
        ],
      },
    ],
  },
  {
    key: "timesheet",
    name: "Timesheets",
    submodules: [
      {
        key: "entries",
        name: "Entries",
        screens: [
          { key: "timesheet-log", name: "Timesheet Log" },
          { key: "timesheet-approvals", name: "Timesheet Approvals" },
        ],
      },
      {
        key: "config",
        name: "Configuration",
        screens: [{ key: "timesheet-formats", name: "Timesheet Formats" }],
      },
    ],
  },
  {
    key: "payroll",
    name: "Finance & Payroll",
    submodules: [
      {
        key: "run",
        name: "Payroll Run",
        screens: [
          { key: "salary-structure", name: "Salary Structure" },
          { key: "payroll-run", name: "Process Payroll" },
          { key: "payslips", name: "Payslips" },
        ],
      },
      {
        key: "loans",
        name: "Loans & Advances",
        screens: [
          { key: "loan-requests", name: "Loan Requests" },
          { key: "repayments", name: "Repayment Schedule" },
        ],
      },
      {
        key: "claims",
        name: "Claims & Reimbursements",
        screens: [
          { key: "reimbursements", name: "Reimbursements" },
          { key: "insurance-claims", name: "Insurance Claims" },
        ],
      },
    ],
  },
  {
    key: "recruitment",
    name: "Recruitment",
    submodules: [
      {
        key: "pipeline",
        name: "Pipeline",
        screens: [
          { key: "recruitment-pipeline", name: "Hiring Pipeline" },
          { key: "job-postings", name: "Job Postings" },
          { key: "job-locations", name: "Job Locations" },
        ],
      },
      {
        key: "candidates",
        name: "Candidates",
        screens: [
          { key: "candidate-list", name: "Candidates" },
          { key: "assessments", name: "Assessments" },
          { key: "interviews", name: "Interviews" },
          { key: "offers", name: "Offer Letters" },
        ],
      },
      {
        key: "recruitment-masters",
        name: "Recruitment Masters",
        screens: [
          { key: "rounds", name: "Interview Rounds" },
          { key: "recruitment-config", name: "Recruitment Configuration" },
        ],
      },
    ],
  },
  {
    key: "performance",
    name: "Performance",
    submodules: [
      {
        key: "reviews",
        name: "Reviews",
        screens: [
          { key: "review-cycles", name: "Review Cycles" },
          { key: "employee-reviews", name: "Employee Reviews" },
          { key: "appraisals", name: "Appraisals" },
        ],
      },
      {
        key: "indicators",
        name: "Indicators",
        screens: [
          { key: "perf-indicators", name: "Performance Indicators" },
          { key: "indicator-categories", name: "Indicator Categories" },
          { key: "goal-types", name: "Goal Types" },
        ],
      },
    ],
  },
  {
    key: "training",
    name: "Training",
    submodules: [
      {
        key: "programs",
        name: "Programs",
        screens: [
          { key: "trainings", name: "Trainings" },
          { key: "training-types", name: "Training Types" },
          { key: "trainers", name: "Trainers" },
        ],
      },
    ],
  },
  {
    key: "workplace",
    name: "Workplace",
    submodules: [
      {
        key: "grievance",
        name: "Grievance",
        screens: [
          { key: "complaints", name: "Complaints" },
          { key: "support-tickets", name: "Support Tickets" },
        ],
      },
      {
        key: "comms",
        name: "Communication",
        screens: [
          { key: "announcements", name: "Announcements" },
          { key: "policies", name: "Policies & Docs" },
        ],
      },
      { key: "work", name: "Work Management", screens: [{ key: "tasks", name: "Tasks" }] },
    ],
  },
  {
    key: "configuration",
    name: "Configuration",
    submodules: [
      {
        key: "org-setup",
        name: "Organization Setup",
        screens: [
          { key: "infrastructure", name: "Infrastructure" },
          { key: "masters", name: "Masters" },
          { key: "templates", name: "Document Templates" },
          { key: "settings", name: "Settings" },
        ],
      },
      {
        key: "access",
        name: "Access Control",
        screens: [
          { key: "users", name: "Users" },
          { key: "roles", name: "Roles & Permissions" },
          { key: "temporary-access", name: "Temporary Access" },
        ],
      },
    ],
  },
  {
    key: "assets",
    name: "Assets",
    submodules: [
      {
        key: "register",
        name: "Asset Register",
        screens: [
          { key: "asset-register", name: "Asset Register" },
          { key: "asset-licenses", name: "Licenses & Renewals" },
        ],
      },
      {
        key: "issuance",
        name: "Issuance",
        screens: [
          { key: "asset-issuance", name: "Issuance & Returns" },
          { key: "asset-transfers", name: "Transfers & Handover" },
        ],
      },
      {
        key: "requests",
        name: "Requests",
        screens: [
          { key: "asset-requests", name: "Asset Requests" },
          { key: "my-assets", name: "My Assets (Self-Service)" },
        ],
      },
    ],
  },
  {
    key: "tours",
    name: "Tours",
    submodules: [
      {
        key: "requests",
        name: "Requests",
        screens: [
          { key: "my-tours", name: "My Tours (Self-Service)" },
          { key: "all-tours", name: "All Tours" },
        ],
      },
      {
        key: "approvals",
        name: "Approvals",
        screens: [{ key: "tour-approvals", name: "Tour Approvals (HOD/HR/Finance)" }],
      },
    ],
  },
];
export const PERMISSION_ACTIONS = ['View', 'Edit', 'Delete'];
export const screenId = (m, s, sc) => `${m}.${s}.${sc}`;
/** [{ key, name, screens: [{ id, name, sub }] }] - the tree flattened to one screen list per module. */
export const MODULE_SCREENS = RBAC_MODULES.map((m) => ({
  key: m.key,
  name: m.name,
  screens: m.submodules.flatMap((s) =>
    s.screens.map((sc) => ({ id: screenId(m.key, s.key, sc.key), name: sc.name, sub: s.name })),
  ),
}));
