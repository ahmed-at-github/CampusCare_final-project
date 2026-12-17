import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  ChevronDown,
  EyeOff,
  LockKeyhole,
  LayoutGrid,
  List,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
  X,
} from "lucide-react";
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
  type PublicComplaintView,
} from "@cmp3/shared";
import { PublicRatingSummary } from "../components/complaints/PublicRatingSummary";
import { Button } from "../components/ui/button";
import { StatusBadge } from "../components/shared/StatusBadge";
import {
  usePublicComplaints,
  useRemovePublicVisibility,
} from "../hooks/public";

function displayDate(value: string | null): string {
  return value
    ? new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(
        new Date(value),
      )
    : "Not set";
}

export function PublicDashboardPage() {
  const pageSize = 20;
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState<ComplaintCategory | "">("");
  const [status, setStatus] = useState<ComplaintStatus | "">("");
  const [component, setComponent] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [pendingRemoval, setPendingRemoval] =
    useState<PublicComplaintView | null>(null);
  const complaintsQuery = usePublicComplaints({
    ...(category ? { category } : {}),
    ...(status ? { status } : {}),
    ...(component ? { component } : {}),
  });
  const removeMutation = useRemovePublicVisibility();
  const complaints = complaintsQuery.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil(complaints.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleComplaints = complaints.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const components = complaintsQuery.data?.components ?? [];
  const hasFilters = Boolean(category || status || component);
  const activeFilterCount = [category, status, component].filter(Boolean).length;

  function clearFilters(): void {
    setPage(1);
    setCategory("");
    setStatus("");
    setComponent("");
  }

  function confirmRemoval(): void {
    if (!pendingRemoval) return;
    removeMutation.mutate(pendingRemoval.id, {
      onSuccess: () => setPendingRemoval(null),
    });
  }

  return (
    <main className="page-shell public-dashboard-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">
            <i className="eyebrow-dot" />
            COMMUNITY VIEW
          </span>
          <h1>Public dashboard</h1>
          <p>Track complaints shared with the university community.</p>
        </div>
        <span className="public-privacy-chip">
          <LockKeyhole size={14} aria-hidden="true" />
          Sign in required
        </span>
      </div>

      <section
        className="public-privacy-notice"
        aria-label="Privacy information"
      >
        <span className="public-privacy-icon">
          <ShieldCheck size={17} aria-hidden="true" />
        </span>
        <div>
          <strong>Descriptions shared by choice</strong>
          <p>
            {complaintsQuery.data ? `${complaintsQuery.data.percentage}% of each submitted description is shown. ` : "An Admin sets how much of each submitted description is shown. "}
            At 100%, the full description appears. Text may contain identifying details.
            Account identities, written feedback and resolutions are excluded.
          </p>
        </div>
      </section>

      <section
        className="panel public-complaints-panel"
        aria-labelledby="public-complaints-title"
      >
        <div className="panel-heading public-panel-heading">
          <div>
            <h2 id="public-complaints-title">Shared complaints</h2>
            <p>
              {complaintsQuery.isLoading
                ? "Loading…"
                : `${visibleComplaints.length} shown · ${complaints.length} total`}
            </p>
          </div>
          <span className="public-opt-in-note">
            <LockKeyhole size={13} aria-hidden="true" />
            Shared by complainer choice
          </span>
        </div>

        <div className="public-filter-toolbar">
          <button type="button" className="complaint-filter-disclosure public-filter-disclosure" aria-expanded={filtersOpen} aria-controls="public-filter-controls" onClick={() => setFiltersOpen((open) => !open)}>
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount} active)` : ""}</span>
            <ChevronDown size={14} aria-hidden="true" />
          </button>
          <div className="public-view-toolbar" role="group" aria-label="Preview style">
            <button type="button" className={view === "grid" ? "public-view-button is-active" : "public-view-button"} aria-pressed={view === "grid"} onClick={() => setView("grid")}><LayoutGrid size={15} aria-hidden="true" />Grid</button>
            <button type="button" className={view === "list" ? "public-view-button is-active" : "public-view-button"} aria-pressed={view === "list"} onClick={() => setView("list")}><List size={15} aria-hidden="true" />List</button>
          </div>
          <div id="public-filter-controls" className="public-filters" aria-label="Filter shared complaints" hidden={!filtersOpen}>
            <label>
              <span>Category</span>
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(event) => {
                  setPage(1);
                  setCategory(
                    COMPLAINT_CATEGORIES.find(
                      (item) => item === event.currentTarget.value,
                    ) ?? "",
                  );
                }}
              >
                <option value="">All categories</option>
                {COMPLAINT_CATEGORIES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Status</span>
              <select
                aria-label="Filter by status"
                value={status}
                onChange={(event) => {
                  setPage(1);
                  setStatus(
                    COMPLAINT_STATUSES.find(
                      (item) => item === event.currentTarget.value,
                    ) ?? "",
                  );
                }}
              >
                <option value="">All statuses</option>
                {COMPLAINT_STATUSES.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>Component</span>
              <select
                aria-label="Filter by component"
                value={component}
                onChange={(event) => { setPage(1); setComponent(event.currentTarget.value); }}
              >
                <option value="">All components</option>
                {components.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {hasFilters && (
            <Button
              variant="secondary"
              className="public-clear-filters"
              onClick={clearFilters}
            >
              Clear filters
            </Button>
          )}
        </div>

        {complaintsQuery.isError ? (
          <div className="complaint-empty public-empty" role="alert">
            <strong>Couldn’t load shared complaints</strong>
            <p>{complaintsQuery.error.message}</p>
            <Button
              variant="secondary"
              onClick={() => void complaintsQuery.refetch()}
            >
              Try again
            </Button>
          </div>
        ) : complaintsQuery.isLoading ? (
          <div className="complaint-empty public-empty" role="status">
            Loading shared complaints…
          </div>
        ) : complaints.length ? (
          <>
          <div className={`public-card-list${view === "list" ? " public-card-list-compact" : ""}`}>
            {visibleComplaints.map((complaint) => (
              <article className="public-complaint-card" key={complaint.id}>
                <div className="public-card-topline">
                  <div className="public-card-heading">
                    <span className="public-category-label">
                      {complaint.category}
                    </span>
                    {view === "grid" && <h3>{complaint.component}</h3>}
                  </div>
                  <div className="public-card-status-line"><StatusBadge status={complaint.status} />{view === "list" && <PublicRatingSummary {...complaint.rating} />}</div>
                </div>
                <p
                  className="public-description-preview"
                  aria-label={complaintsQuery.data?.percentage === 100 ? "Submitted description" : "Description excerpt"}
                >
                  {complaint.descriptionPreview}
                </p>
                {view === "grid" && <dl className="public-card-facts">
                  <div>
                    <dt>Priority</dt>
                    <dd>
                      <span
                        className={`priority-label priority-${complaint.priority?.toLowerCase() ?? "unset"}`}
                      >
                        {complaint.priority ?? "Not set"}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt>Submitted</dt>
                    <dd>
                      <CalendarDays size={13} aria-hidden="true" />
                      {displayDate(complaint.submittedAt)}
                    </dd>
                  </div>
                  <div>
                    <dt>Last updated</dt>
                    <dd>{displayDate(complaint.updatedAt)}</dd>
                  </div>
                  <div>
                    <dt>Due date</dt>
                    <dd className={complaint.overdue ? "public-overdue" : ""}>
                      {displayDate(complaint.dueAt)}
                      {complaint.overdue && <span>Overdue</span>}
                    </dd>
                  </div>
                  <div>
                    <dt>Co-signers</dt>
                    <dd>
                      <UsersRound size={13} aria-hidden="true" />
                      {complaint.coSignerCount}
                    </dd>
                  </div>
                  <div>
                    <dt>Outcome</dt>
                    <dd>{complaint.outcome ?? "—"}</dd>
                  </div>
                  <div>
                    <dt>Participant rating</dt>
                    <dd>
                      <PublicRatingSummary {...complaint.rating} />
                    </dd>
                  </div>
                </dl>}
                {view === "grid" && complaint.canRemovePublic && (
                  <div className="public-owner-actions">
                    <p>
                      <LockKeyhole size={13} aria-hidden="true" />
                      Owner control
                    </p>
                    <Button
                      variant="secondary"
                      className="public-remove-button"
                      onClick={() => setPendingRemoval(complaint)}
                    >
                      <EyeOff size={14} aria-hidden="true" />
                      Remove from public view
                    </Button>
                  </div>
                )}
              </article>
            ))}
          </div>
          <nav className="complaint-pagination public-pagination" aria-label="Public complaint pages">
            <Button variant="secondary" className="pagination-button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ArrowLeft size={14} aria-hidden="true" />Previous</Button>
            <span aria-live="polite">Page {currentPage} of {pageCount}</span>
            <Button variant="secondary" className="pagination-button" aria-label="Next page" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Next<ArrowRight size={14} aria-hidden="true" /></Button>
          </nav>
          </>
        ) : (
          <div className="complaint-empty public-empty">
            <LockKeyhole size={19} aria-hidden="true" />
            <strong>
              {hasFilters
                ? "No shared complaints match these filters"
                : "No complaints are shared yet"}
            </strong>
            <p>
              {hasFilters
                ? "Try another filter or clear your selections."
                : "Complaints will appear here when their complainers choose to share them."}
            </p>
            {hasFilters && (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}
      </section>

      {pendingRemoval && (
        <div
          className="ownership-dialog-backdrop public-removal-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !removeMutation.isPending
            )
              setPendingRemoval(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !removeMutation.isPending)
              setPendingRemoval(null);
          }}
        >
          <section
            className="ownership-dialog public-removal-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="public-removal-title"
            aria-describedby="public-removal-description"
          >
            <div className="panel-heading">
              <div>
                <h3 id="public-removal-title">Remove from public dashboard?</h3>
                <p id="public-removal-description">
                  This will hide the shared summary for{" "}
                  {pendingRemoval.component}.
                </p>
              </div>
              <Button
                variant="ghost"
                aria-label="Close dialog"
                disabled={removeMutation.isPending}
                onClick={() => setPendingRemoval(null)}
              >
                <X size={17} aria-hidden="true" />
              </Button>
            </div>
            <div className="public-removal-warning">
              <EyeOff size={16} aria-hidden="true" />
              <span>
                This action is permanent. The complaint cannot be added to the
                public dashboard again.
              </span>
            </div>
            {removeMutation.isError && (
              <p className="public-removal-error" role="alert">
                {removeMutation.error.message}
              </p>
            )}
            <div className="ownership-dialog-footer">
              <Button
                variant="secondary"
                disabled={removeMutation.isPending}
                onClick={() => setPendingRemoval(null)}
              >
                Cancel
              </Button>
              <Button
                className="public-confirm-removal"
                disabled={removeMutation.isPending}
                onClick={confirmRemoval}
              >
                {removeMutation.isPending ? "Removing…" : "Remove permanently"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
