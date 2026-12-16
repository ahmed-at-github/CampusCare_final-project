import { useState } from "react";
import { AlertTriangle, ArrowLeft, ArrowRight, ArrowUpRight, ChevronDown, Search, SlidersHorizontal, UsersRound } from "lucide-react";
import { COMPLAINT_STATUSES, MOCK_USER_ROLE, PRIORITIES, type MockUserRole } from "@cmp3/shared";
import { Link } from "react-router-dom";
import { useComplaints } from "../../hooks/complaints";
import { Button } from "../ui/button";
import { StatusBadge } from "../shared/StatusBadge";

function displayDate(value: string | null): string {
  return value ? new Date(value).toLocaleDateString() : "Not set";
}

export function ComplaintPreview({ role }: { role: MockUserRole }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<(typeof COMPLAINT_STATUSES)[number] | "">("");
  const [priority, setPriority] = useState<(typeof PRIORITIES)[number] | "">("");
  const [componentId, setComponentId] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useComplaints({
    search: search || undefined,
    status: status || undefined,
    priority: priority || undefined,
    componentId: componentId || undefined,
    overdueOnly: overdueOnly ? "true" : undefined,
    page,
    pageSize: 20,
  });
  const cases = data?.items ?? [];
  const components = data?.components ?? [];
  const title = role === MOCK_USER_ROLE.STUDENT ? "My complaints" : role === MOCK_USER_ROLE.OWNER ? "Owned by me" : role === MOCK_USER_ROLE.CCM ? "CCM queue" : "Assigned to me";
  const activeFilterCount = [status, priority, componentId, overdueOnly].filter(Boolean).length;
  const hasFilters = search.length > 0 || status.length > 0 || priority.length > 0 || componentId.length > 0 || overdueOnly;
  function resetFilters() {
    setSearch("");
    setStatus("");
    setPriority("");
    setComponentId("");
    setOverdueOnly(false);
    setPage(1);
  }

  return <main className="page-shell complaint-list-page"><div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />CASE MANAGEMENT</span><h1>Complaints</h1><p>Track cases available to your account and see what needs attention.</p></div></div>
    <section className="panel complaint-list-panel"><div className="panel-heading complaint-list-heading"><div><h2>{title}</h2><p>{isLoading ? "Loading cases…" : `${cases.length} shown · ${data?.total ?? 0} total`}</p></div></div>
      <div className="complaint-filter-toolbar"><label className="search-box"><Search size={14} /><input aria-label="Search complaints" placeholder="Search ID, description or component" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} /></label><button type="button" className="complaint-filter-disclosure" aria-expanded={filtersOpen} aria-controls="complaint-filter-controls" onClick={() => setFiltersOpen((open) => !open)}><SlidersHorizontal size={14} /><span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ""}</span><ChevronDown size={14} aria-hidden="true" /></button><div id="complaint-filter-controls" className="complaint-filters" hidden={!filtersOpen}><label><span>Status</span><select value={status} onChange={(event) => { setStatus(COMPLAINT_STATUSES.find((item) => item === event.currentTarget.value) ?? ""); setPage(1); }}><option value="">All statuses</option>{COMPLAINT_STATUSES.map((item) => <option key={item}>{item}</option>)}</select></label><label><span>Priority</span><select value={priority} onChange={(event) => { setPriority(PRIORITIES.find((item) => item === event.currentTarget.value) ?? ""); setPage(1); }}><option value="">All priorities</option>{PRIORITIES.map((item) => <option key={item}>{item}</option>)}</select></label><label><span>Component</span><select value={componentId} onChange={(event) => { setComponentId(event.target.value); setPage(1); }}><option value="">All components</option>{components.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select></label><label className="overdue-filter"><input type="checkbox" checked={overdueOnly} onChange={(event) => { setOverdueOnly(event.target.checked); setPage(1); }} /> Overdue only</label></div>{hasFilters && <Button variant="secondary" className="clear-filters-button" onClick={resetFilters}>Clear filters</Button>}</div>
      {isLoading ? <div className="complaint-loading" aria-live="polite">Loading complaints…</div>
        : error ? <div className="complaint-error" role="alert"><strong>{error.message}</strong><p>{error.message.includes("Admins cannot") ? "Admins can use the system overview, but cannot open complaint content." : "Try again in a moment."}</p></div>
          : cases.length ? <><div className="table-wrap complaint-desktop-table"><table><thead><tr><th>Case</th><th>Component</th><th>Status</th><th>Priority</th><th>Overall owner</th><th>Due date</th><th /></tr></thead><tbody>{cases.map((complaint) => <tr key={complaint.id}><td><Link className="complaint-table-link" to={`/complaints/${complaint.trackingId}`}><b>{complaint.trackingId}</b>{complaint.flaggedAlreadyRaised && <span className="already-raised-badge"><AlertTriangle size={12} />Already raised</span>}{complaint.coSignerCount > 0 && <span className="complaint-cosigner-badge"><UsersRound size={12} />{complaint.coSignerCount} co-signer{complaint.coSignerCount === 1 ? "" : "s"}</span>}<small>{complaint.title}</small></Link></td><td>{complaint.component}</td><td><StatusBadge status={complaint.status} /></td><td>{complaint.priority ? <span className={`priority-label priority-${complaint.priority.toLowerCase()}`}>{complaint.priority}</span> : "Not set"}</td><td>{complaint.ownerName ? <><b>{complaint.ownerName}</b><small>{complaint.ownerRole}{complaint.ownerMemberRole ? ` · ${complaint.ownerMemberRole.replaceAll("_", " ")}` : ""}</small></> : complaint.ownerRole}</td><td><span className={complaint.overdue ? "due-date is-overdue" : "due-date"}>{displayDate(complaint.dueDate)}{complaint.overdue && <small>Overdue</small>}</span></td><td><Link to={`/complaints/${complaint.trackingId}`} aria-label={`Open ${complaint.trackingId}`} className="icon-button"><ArrowUpRight size={15} /></Link></td></tr>)}</tbody></table></div>
            <div className="complaint-mobile-cards">{cases.map((complaint) => <article className="complaint-mobile-card" key={complaint.id}>
              <h3><Link to={`/complaints/${complaint.trackingId}`}><span>{complaint.title}</span><ArrowUpRight size={16} aria-hidden="true" /><small>{complaint.trackingId}</small></Link></h3>
              <div className="complaint-mobile-status"><StatusBadge status={complaint.status} /><span className={complaint.overdue ? "due-date is-overdue" : "due-date"}>{complaint.overdue ? "Overdue · " : "Due: "}{displayDate(complaint.dueDate)}</span></div>
              <dl><div><dt>Component</dt><dd>{complaint.component}</dd></div><div><dt>Overall owner</dt><dd>{complaint.ownerName ?? complaint.ownerRole}{complaint.ownerName && <small>{complaint.ownerRole}{complaint.ownerMemberRole ? ` · ${complaint.ownerMemberRole.replaceAll("_", " ")}` : ""}</small>}</dd></div><div><dt>Priority</dt><dd>{complaint.priority ?? "Not set"}</dd></div></dl>
              {(complaint.flaggedAlreadyRaised || complaint.coSignerCount > 0) && <div className="complaint-mobile-flags">{complaint.flaggedAlreadyRaised && <span className="already-raised-badge"><AlertTriangle size={12} />Already raised</span>}{complaint.coSignerCount > 0 && <span className="complaint-cosigner-badge"><UsersRound size={12} />{complaint.coSignerCount} co-signer{complaint.coSignerCount === 1 ? "" : "s"}</span>}</div>}
            </article>)}</div>
            <nav className="complaint-pagination" aria-label="Complaint pages"><Button variant="secondary" className="pagination-button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}><ArrowLeft size={14} aria-hidden="true" />Previous</Button><span aria-live="polite">Page {data?.page ?? page} of {Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 20)))}</span><Button variant="secondary" className="pagination-button" aria-label="Next page" disabled={page * (data?.pageSize ?? 20) >= (data?.total ?? 0)} onClick={() => setPage((current) => current + 1)}>Next<ArrowRight size={14} aria-hidden="true" /></Button></nav></>
            : <div className="complaint-empty"><Search size={19} /><strong>{hasFilters ? "No complaints match these filters" : "No complaints available"}</strong><p>{hasFilters ? "Try a different search or clear one of the filters." : "Cases available to your account will appear here."}</p>{hasFilters && <Button variant="secondary" onClick={resetFilters}>Clear filters</Button>}</div>}
    </section></main>;
}
