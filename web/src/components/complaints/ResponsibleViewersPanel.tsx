import { useState } from "react";
import { Eye, UsersRound } from "lucide-react";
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
    } catch (caught) {
      setSaveError(caught instanceof Error ? caught.message : "The viewer list could not be saved.");
    }
  }

  function toggle(id: string) {
    setDraft((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  return <section className="panel responsible-viewers" aria-labelledby="responsible-viewers-heading">
    <div className="panel-heading"><div><h2 id="responsible-viewers-heading">Responsible viewers</h2><p>Selected staff can read this complaint and its attachments.</p></div><Eye size={16} aria-hidden="true" /></div>
    {loading ? <p className="muted-copy" role="status">Loading responsible viewers…</p> : error ? <div className="responsible-viewers-error" role="alert"><p>{error}</p>{onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}</div> : <>
      {viewers.length ? <ul className="responsible-viewers-list">{viewers.map((viewer) => <li key={viewer.id}><span className="avatar-mark small-avatar" aria-hidden="true">{viewer.name.slice(0, 1).toUpperCase()}</span><span><strong>{viewer.name}</strong><small>{viewer.title} · {viewer.component}</small></span></li>)}</ul> : <p className="responsible-viewers-empty">No responsible viewers have been selected for this complaint.</p>}
      <p className="responsible-viewers-privacy"><UsersRound size={14} aria-hidden="true" /> Anonymous identity and individual ratings keep their separate access rules.</p>
      {canManage && isOpen && !editing && <Button variant="secondary" onClick={startEditing}>{viewers.length ? "Manage viewers" : "Add viewers"}</Button>}
      {canManage && !isOpen && <p className="muted-copy">The viewer list is fixed for a closed or merged complaint.</p>}
      {editing && <div className="responsible-viewers-editor">
        <label htmlFor="responsible-viewers-search">Find staff in involved components</label>
        <input id="responsible-viewers-search" type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name, role or component" disabled={pending} />
        <p className="responsible-viewers-selection" role="status">{draft.length} selected</p>
        <fieldset disabled={pending}><legend>Eligible members</legend>{visible.length ? <div className="responsible-viewers-options">{visible.map((candidate) => <label key={candidate.id}><input type="checkbox" checked={selected.has(candidate.id)} onChange={() => toggle(candidate.id)} /><span><strong>{candidate.name}</strong><small>{candidate.title} · {candidate.component}</small></span></label>)}</div> : <p className="responsible-viewers-empty">{candidates.length ? "No matching staff. Try another search." : "No active members are available in the involved components."}</p>}</fieldset>
        {saveError && <p className="responsible-viewers-save-error" role="alert">{saveError}</p>}
        <div className="responsible-viewers-actions"><Button variant="secondary" disabled={pending} onClick={() => setEditing(false)}>Cancel</Button><Button disabled={pending || !onSave || draft.length === viewers.length && draft.every((id) => viewers.some((viewer) => viewer.id === id))} onClick={save}>{pending ? "Saving…" : "Save viewers"}</Button></div>
      </div>}
    </>}
  </section>;
}
