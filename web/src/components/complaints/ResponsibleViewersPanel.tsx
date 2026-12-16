import { useEffect, useRef, useState } from "react";
import { ChevronDown, Eye, UsersRound } from "lucide-react";
import { Button } from "../ui/button";

export type ResponsibleViewer = {
  id: string;
  name: string;
  title: string;
  component: string;
};

type Props = {
  viewers: ResponsibleViewer[];
  candidates: ResponsibleViewer[];
  canManage: boolean;
  isOpen: boolean;
  loading?: boolean;
  error?: string;
  pending?: boolean;
  onRetry?: () => void;
  onSave?: (ids: string[]) => Promise<void>;
};

export function ResponsibleViewersPanel({ viewers, candidates, canManage, isOpen, loading = false, error, pending = false, onRetry, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [saveError, setSaveError] = useState("");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (editing && dialog && !dialog.open) dialog.showModal();
  }, [editing]);
  const selected = new Set(draft);
  const visible = candidates.filter((candidate) => `${candidate.name} ${candidate.title} ${candidate.component}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  function startEditing() {
    setDraft(viewers.map((viewer) => viewer.id));
    setSearch("");
    setSaveError("");
    setEditing(true);
  }

  async function save() {
    if (!onSave) return;
    setSaveError("");
    try {
      await onSave(draft);
      setEditing(false);
      requestAnimationFrame(() => triggerRef.current?.focus());
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "The viewer list could not be saved.");
    }
  }

  function toggle(id: string) {
    setDraft((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  return <details className="panel responsible-viewers case-people-disclosure" aria-labelledby="responsible-viewers-heading">
    <summary className="panel-heading case-people-summary"><div><h2 id="responsible-viewers-heading">Responsible viewers</h2><p>Selected staff can read this complaint and its attachments.</p></div><span className="case-people-summary-icons"><Eye size={16} aria-hidden="true" /><ChevronDown size={18} className="case-people-chevron" aria-hidden="true" /></span></summary>
    {loading ? <p className="muted-copy" role="status">Loading responsible viewers…</p> : error ? <div className="responsible-viewers-error" role="alert"><p>{error}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}</div> : <>
      {viewers.length ? <ul className="responsible-viewers-list">{viewers.map((viewer) => <li key={viewer.id}><span className="avatar-mark small-avatar" aria-hidden="true">{viewer.name.slice(0, 1).toUpperCase()}</span><span><strong>{viewer.name}</strong><small>{viewer.title} · {viewer.component}</small></span></li>)}</ul> : <p className="responsible-viewers-empty">No responsible viewers have been selected for this complaint.</p>}
      <p className="responsible-viewers-privacy"><UsersRound size={14} aria-hidden="true" /> Anonymous identity and individual ratings keep their separate access rules.</p>
      {canManage && isOpen && <Button className="responsible-viewers-manage" onClick={(event) => { triggerRef.current = event.currentTarget; startEditing(); }}><UsersRound size={16} aria-hidden="true" />{viewers.length ? "Manage viewers" : "Add viewers"}</Button>}
      {canManage && !isOpen && <p className="muted-copy">The viewer list is fixed for a closed or merged complaint.</p>}
      {editing && <dialog ref={dialogRef} className="responsible-viewers-dialog" aria-labelledby="responsible-viewers-dialog-title" aria-describedby="responsible-viewers-dialog-description" onClose={() => { setEditing(false); requestAnimationFrame(() => triggerRef.current?.focus()); }} onCancel={(event) => { if (pending) event.preventDefault(); }}>
        <div className="responsible-viewers-dialog-heading"><div><h3 id="responsible-viewers-dialog-title">Manage responsible viewers</h3><p id="responsible-viewers-dialog-description">Select staff who may read this complaint and its attachments.</p></div><Button variant="ghost" aria-label="Close viewers dialog" disabled={pending} onClick={() => dialogRef.current?.close()}>×</Button></div>
        <div className="responsible-viewers-editor">
        <label htmlFor="responsible-viewers-search">Find staff in involved components</label>
        <input id="responsible-viewers-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, role or component" disabled={pending} autoFocus />
        <p className="responsible-viewers-selection" role="status">{draft.length} selected</p>
        <fieldset disabled={pending}><legend>Eligible members</legend>{visible.length ? <div className="responsible-viewers-options">{visible.map((candidate) => <label key={candidate.id}><input type="checkbox" checked={selected.has(candidate.id)} onChange={() => toggle(candidate.id)} /><span><strong>{candidate.name}</strong><small>{candidate.title} · {candidate.component}</small></span></label>)}</div> : <p className="responsible-viewers-empty">{candidates.length ? "No matching staff. Try another search." : "No active members are available in the involved components."}</p>}</fieldset>
        {saveError && <p className="responsible-viewers-save-error" role="alert">{saveError}</p>}
        <div className="responsible-viewers-actions"><Button variant="secondary" disabled={pending} onClick={() => dialogRef.current?.close()}>Cancel</Button><Button disabled={pending || !onSave || draft.length === viewers.length && draft.every((id) => viewers.some((viewer) => viewer.id === id))} onClick={save}>{pending ? "Saving…" : "Save viewers"}</Button></div>
        </div>
      </dialog>}
    </>}
  </details>;
}
