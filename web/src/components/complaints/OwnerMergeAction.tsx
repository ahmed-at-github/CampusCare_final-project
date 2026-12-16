import { useEffect, useState } from "react";
import { ArrowRight, Check, GitMerge, Search, ShieldCheck, X } from "lucide-react";
import { COMPLAINT_STATUS, type ComplaintStatus } from "@cmp3/shared";
import { useMergeComplaint, useOwnerMergeCandidates } from "../../hooks/complaints";
import { Button } from "../ui/button";

type Candidate = {
  id: string;
  trackingId: string;
  title: string;
  component: string;
  status: ComplaintStatus;
  coSignerCount: number;
};

const mergeableStatuses: ComplaintStatus[] = [
  COMPLAINT_STATUS.SUBMITTED,
  COMPLAINT_STATUS.TRIAGED,
  COMPLAINT_STATUS.ASSIGNED,
  COMPLAINT_STATUS.IN_PROGRESS,
];

export function OwnerMergeAction({ trackingId, status, canManageOwnership, isMergeSurvivor }: {
  trackingId: string;
  status: ComplaintStatus;
  canManageOwnership: boolean;
  isMergeSurvivor: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [cursor, setCursor] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [selected, setSelected] = useState<Candidate | null>(null);
  const [notice, setNotice] = useState("");
  const candidatesQuery = useOwnerMergeCandidates(trackingId, isOpen, search.trim(), cursor);
  const merge = useMergeComplaint(trackingId);

  useEffect(() => {
    if (!candidatesQuery.data) return;
    setCandidates((current) => cursor
      ? [...current, ...candidatesQuery.data.items]
      : candidatesQuery.data.items);
  }, [candidatesQuery.data, cursor]);

  if (!canManageOwnership || !mergeableStatuses.includes(status)) return notice ? <p className="owner-merge-notice" role="status">{notice}</p> : null;
  if (isMergeSurvivor) return <p className="merge-survivor-notice" role="status">This case is already the survivor of merged complaints. It can receive more duplicates, but it can’t be merged away.</p>;

  function openPicker() {
    setNotice("");
    setSearch("");
    setCursor(null);
    setCandidates([]);
    setSelected(null);
    merge.reset();
    setIsOpen(true);
  }

  function changeSearch(value: string) {
    setSearch(value);
    setCursor(null);
    setCandidates([]);
    setSelected(null);
    merge.reset();
  }

  function confirmMerge() {
    if (!selected) return;
    merge.mutate({ survivorTrackingId: selected.trackingId }, {
      onSuccess: () => {
        setNotice(`${trackingId} was merged into ${selected.trackingId}.`);
        setIsOpen(false);
      },
    });
  }

  return <div className="owner-merge-action">
    <button type="button" className="workflow-action-option" onClick={openPicker}>
      <span className="workflow-action-icon" aria-hidden="true"><GitMerge size={18} /></span>
      <span className="workflow-action-copy"><b>Merge duplicate</b><small>Choose an existing complaint in this component to continue.</small></span>
      <ArrowRight size={15} aria-hidden="true" />
    </button>
    {notice && <p className="owner-merge-notice" role="status">{notice}</p>}
    {isOpen && <div className="ownership-dialog-backdrop ccm-merge-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setIsOpen(false); }}>
      <section className="ownership-dialog ccm-merge-dialog" role="dialog" aria-modal="true" aria-labelledby="owner-merge-dialog-title" aria-describedby="owner-merge-dialog-description">
        <div className="panel-heading"><div><h3 id="owner-merge-dialog-title">Choose a surviving complaint</h3><p id="owner-merge-dialog-description">Select an open complaint in this component. It will stay active and keep its current Owner.</p></div><Button variant="ghost" aria-label="Close complaint search" onClick={() => setIsOpen(false)}><X size={17} /></Button></div>
        <label className="ccm-merge-search"><Search size={16} /><input autoFocus aria-label="Search eligible complaints" placeholder="Search tracking ID or complaint title" value={search} onChange={(event) => changeSearch(event.target.value)} /></label>
        <div className="ccm-merge-results" role="region" aria-label="Eligible survivor complaints" aria-busy={candidatesQuery.isLoading}>
          {candidatesQuery.isLoading && <p className="ccm-merge-list-state" role="status">Loading possible surviving cases…</p>}
          {candidatesQuery.isError && <div className="ccm-merge-empty" role="alert"><strong>Couldn’t load merge candidates</strong><span>{candidatesQuery.error.message}</span><Button type="button" variant="secondary" onClick={() => void candidatesQuery.refetch()}>Try again</Button></div>}
          {!candidatesQuery.isLoading && !candidatesQuery.isError && candidates.length === 0 && <p className="ccm-merge-list-state">{search ? `No open complaints match “${search}”.` : "No eligible open complaints are available in this component."}</p>}
          {candidates.map((candidate) => <button type="button" aria-pressed={selected?.id === candidate.id} className={`ccm-merge-option ${selected?.id === candidate.id ? "is-selected" : ""}`} key={candidate.id} onClick={() => setSelected(candidate)}>
            <span className="ccm-merge-option-main"><span className="ccm-merge-option-top"><strong>{candidate.trackingId}</strong><span className="ccm-merge-status">{candidate.status}</span></span><span className="ccm-merge-option-title">{candidate.title}</span><span className="ccm-merge-option-meta">{candidate.component}<span aria-hidden="true">·</span>{candidate.coSignerCount} co-signer{candidate.coSignerCount === 1 ? "" : "s"}</span></span>
            <span className="ccm-merge-radio" aria-hidden="true">{selected?.id === candidate.id && <Check size={14} />}</span>
          </button>)}
          {candidatesQuery.data?.nextCursor && !candidatesQuery.isFetching && <Button type="button" variant="secondary" className="owner-merge-load-more" onClick={() => setCursor(candidatesQuery.data!.nextCursor)}>Load more complaints</Button>}
          {candidatesQuery.isFetching && !candidatesQuery.isLoading && <p className="ccm-merge-list-state" role="status">Loading more complaints…</p>}
        </div>
        {selected && <div className="ccm-merge-selected"><span className="ccm-merge-selected-icon"><GitMerge size={15} /></span><span><small>Survivor · {selected.status}</small><strong>{selected.trackingId} · {selected.title}</strong><small>{selected.component} · {selected.coSignerCount} co-signer{selected.coSignerCount === 1 ? "" : "s"}</small></span><ShieldCheck size={16} /></div>}
        <p className="owner-merge-consequence">The duplicate will be marked Merged (duplicate). If it was flagged as already raised, its complainer joins the surviving case as a co-signer.</p>
        {merge.error && <p className="workflow-form-error" role="alert">{merge.error.message}</p>}
        <div className="ownership-dialog-footer"><Button variant="secondary" onClick={() => setIsOpen(false)}>Cancel</Button><Button onClick={confirmMerge} disabled={!selected || merge.isPending}>{merge.isPending ? "Merging…" : "Confirm merge"}</Button></div>
      </section>
    </div>}
  </div>;
}
