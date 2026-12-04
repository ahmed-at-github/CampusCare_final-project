import { ArrowRight, Check, ChevronDown, Clock3, FilePlus2, FileText, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { MOCK_USER_ROLE, type MockUserRole } from "@cmp3/shared";
import { useComplaints, useDashboardSummary } from "../../hooks/complaints";
import { StatusBadge } from "../shared/StatusBadge";

function errorMessage(error: Error | null): string {
  return error?.message ?? "The dashboard could not be loaded. Try again.";
}

export function DashboardPreview({ role }: { role: MockUserRole }) {
  const { data: summary, isLoading: summaryLoading, error: summaryError } = useDashboardSummary();
  const ccm = role === MOCK_USER_ROLE.CCM;
  const admin = role === MOCK_USER_ROLE.ADMIN;
  const student = role === MOCK_USER_ROLE.STUDENT;
  const primaryAction = admin
    ? { label: "Manage directory", path: "/admin/components" }
    : ccm ? { label: "Open CCM queue", path: "/ccm/queue" }
      : student ? { label: "Submit complaint", path: "/submit" }
        : { label: role === MOCK_USER_ROLE.OWNER ? "View owned cases" : "View assigned cases", path: "/complaints" };
  const { data: recent, isLoading: recentLoading, error: recentError } = useComplaints({ page: 1, pageSize: 5 }, !admin && !ccm);
  const cards = admin
    ? [
      { label: "Active accounts", value: summary?.activeAccounts, icon: ShieldCheck },
      { label: "Open cases", value: summary?.active, icon: FileText },
      { label: "Resolved this month", value: summary?.resolvedThisMonth, icon: Check },
    ]
    : ccm
      ? [
        { label: "Cases awaiting triage", value: summary?.triagePending, icon: FileText },
        { label: "Active cases", value: summary?.active, icon: ArrowRight },
        { label: "Overdue", value: summary?.overdue, icon: Clock3 },
      ]
      : [
        { label: "My accessible cases", value: summary?.total, icon: FileText },
        { label: "In progress", value: summary?.active, icon: Clock3 },
        { label: "Resolved this month", value: summary?.resolvedThisMonth, icon: Check },
      ];

  return <main className="page-shell dashboard-page"><div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />{role} workspace</span><h1>{student ? "My complaints" : "Dashboard"}</h1><p>{admin ? "Manage the directory and accounts, with aggregate system counts." : "Follow your cases and continue where you left off."}</p></div><Link to={primaryAction.path} className="primary-button dashboard-primary">{student ? <FilePlus2 size={16} /> : <ArrowRight size={16} />}{primaryAction.label}</Link></div>
    <div className="dashboard-summary" aria-label="Workspace summary">{cards.map(({ label, value, icon: Icon }) => <article className="dashboard-summary-item" key={label}><span className="stat-icon"><Icon size={17} /></span><div><strong>{summaryLoading ? "—" : summaryError ? "Unavailable" : value ?? 0}</strong><span>{label}</span></div></article>)}</div>
    {summaryError && <div className="complaint-error" role="alert">{errorMessage(summaryError)}</div>}
    <section className="panel dashboard-cases"><div className="panel-heading"><div><h2>{admin ? "Administration" : ccm ? "CCM cases" : "Recent complaints"}</h2><p>{admin ? "Manage the people and teams supporting CampusCare" : ccm ? "Cases currently owned by the CCM queue" : "Your latest cases, with status and deadlines"}</p></div>{!admin && <Link to={ccm ? "/ccm/queue" : "/complaints"} className="text-link">View all <ArrowRight size={14} /></Link>}</div>
      {admin ? <div className="dashboard-admin-links"><Link to="/admin/components" className="secondary-button">Components and members <ArrowRight size={14} /></Link><Link to="/admin/users" className="secondary-button">User accounts <ArrowRight size={14} /></Link></div>
        : ccm ? <div className="dashboard-queue"><span className="case-symbol"><FileText size={17} /></span><div><strong>{summaryLoading ? "Loading queue…" : summaryError ? "Queue count unavailable" : `${summary?.triagePending ?? 0} cases awaiting triage`}</strong><p>Open the queue to review and route a complaint.</p></div></div>
          : recentLoading ? <div className="complaint-loading" aria-live="polite">Loading recent complaints…</div>
            : recentError ? <div className="complaint-error" role="alert">{errorMessage(recentError)}</div>
              : recent?.items.length ? <div className="case-list">{recent.items.map((complaint) => <Link className="case-row case-row-link" to={`/complaints/${complaint.trackingId}`} key={complaint.id}><span className="case-symbol"><FileText size={15} /></span><div className="case-info"><b>{complaint.title}</b><small>{complaint.trackingId} · {complaint.component}</small><small className={complaint.overdue ? "is-overdue" : ""}>{complaint.overdue ? "Overdue · " : "Due: "}{complaint.dueDate ? new Date(complaint.dueDate).toLocaleDateString() : "Not set"}</small></div><StatusBadge status={complaint.status} /><ArrowRight size={15} aria-hidden="true" className="dashboard-case-arrow" /></Link>)}</div>
                : <div className="complaint-empty"><strong>No complaints yet</strong><p>Cases you can access will appear here.</p></div>}
    </section>
      {!admin && <details className="panel dashboard-help"><summary><span>Help with the complaint process</span><ChevronDown size={16} aria-hidden="true" /></summary><ol className="steps">{[["Submit", "Share the details securely"], ["Review", "The right team takes a look"], ["Resolution", "Track progress and outcome"]].map(([title, detail], index) => <li key={title}><span>{index + 1}</span><div><b>{title}</b><p>{detail}</p></div></li>)}</ol></details>}
  </main>;
}
