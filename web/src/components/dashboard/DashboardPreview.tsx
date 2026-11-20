import { ArrowRight, Check, Clock3, FileText, ListChecks, ShieldCheck } from "lucide-react";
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

  return <main className="page-shell"><div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />OVERVIEW</span><h1>Good morning</h1><p>{admin ? "A high-level view of the complaint system." : "Here’s what’s happening with your complaints today."}</p></div><span className="role-chip"><ShieldCheck size={13} />{role} view</span></div>
    <div className="stat-grid">{cards.map(({ label, value, icon: Icon }) => <article className="stat-card" key={label}><div className="stat-top"><span className="stat-icon"><Icon size={17} /></span></div><strong>{summaryLoading ? "—" : value ?? 0}</strong><span>{label}</span></article>)}</div>
    {summaryError && <div className="complaint-error" role="alert">{errorMessage(summaryError)}</div>}
    <div className="content-grid"><section className="panel"><div className="panel-heading"><div><h2>{admin ? "System overview" : ccm ? "CCM cases" : "Recent complaints"}</h2><p>{admin ? "Aggregate activity across CampusCare" : ccm ? "Cases currently owned by the CCM queue" : "Latest updates across your workspace"}</p></div>{!admin && <Link to={ccm ? "/complaints" : "/complaints"} className="text-link">View all <ArrowRight size={14} /></Link>}</div>
      {admin ? <div className="case-list">{[
        ["Active accounts", summary?.activeAccounts],
        ["Open cases", summary?.active],
        ["Resolved this month", summary?.resolvedThisMonth],
      ].map(([label, value]) => <div className="case-row" key={String(label)}><span className="case-symbol"><ShieldCheck size={15} /></span><div className="case-info"><b>{label}</b><small>Aggregate system count</small></div><strong>{summaryLoading ? "—" : value ?? 0}</strong></div>)}</div>
        : ccm ? <div className="dashboard-queue"><span className="case-symbol"><FileText size={17} /></span><div><strong>{summaryLoading ? "Loading queue…" : `${summary?.triagePending ?? 0} cases awaiting triage`}</strong><p>Open a case to review its details and current history.</p></div><Link to="/complaints" className="secondary-button">View cases</Link></div>
          : recentLoading ? <div className="complaint-loading" aria-live="polite">Loading recent complaints…</div>
            : recentError ? <div className="complaint-error" role="alert">{errorMessage(recentError)}</div>
              : recent?.items.length ? <div className="case-list">{recent.items.map((complaint) => <Link className="case-row case-row-link" to={`/complaints/${complaint.trackingId}`} key={complaint.id}><span className="case-symbol"><FileText size={15} /></span><div className="case-info"><b>{complaint.title}</b><small>{complaint.trackingId} · {complaint.component}</small></div><StatusBadge status={complaint.status} /></Link>)}</div>
                : <div className="complaint-empty"><strong>No complaints yet</strong><p>Cases you can access will appear here.</p></div>}
    </section>
      <section className="panel"><div className="panel-heading"><div><h2>How it works</h2><p>A transparent process, every step</p></div><ListChecks size={17} /></div><ol className="steps">{[["Submit", "Share the details securely"], ["Review", "The right team takes a look"], ["Resolution", "Track progress and outcome"]].map(([title, detail], index) => <li key={title}><span>{index + 1}</span><div><b>{title}</b><p>{detail}</p></div></li>)}</ol></section></div>
  </main>;
}
