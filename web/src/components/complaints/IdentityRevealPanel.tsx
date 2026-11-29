import { useEffect, useState } from "react";
import { Check, LockKeyhole, ShieldCheck, UserRound, X } from "lucide-react";
import { useSetComplaintIdentityGrant } from "../../hooks/complaints";
import { Button } from "../ui/button";

type IdentityReveal = {
  status: "pending" | "granted";
  resolverUserId: string | null;
  resolverName: string | null;
  resolverTitle: string | null;
  resolvers: { id: string; name: string; title: string; componentId: string; component: string }[];
};

export function IdentityRevealPanel({ trackingId, reveal }: { trackingId: string; reveal: IdentityReveal | null }) {
  const [isOpen, setIsOpen] = useState(false);
  const [resolverUserId, setResolverUserId] = useState("");
  const grant = useSetComplaintIdentityGrant(trackingId);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isOpen]);

  if (!reveal) return null;

  function openPicker() {
    setResolverUserId(reveal?.resolverUserId ?? "");
    grant.reset();
    setIsOpen(true);
  }

  function saveChoice() {
    if (!resolverUserId) return;
    grant.mutate({ resolverUserId }, { onSuccess: () => setIsOpen(false) });
  }

  const selectedResolver = reveal.resolvers.find((resolver) => resolver.id === reveal.resolverUserId);

  return <>
    <section className={`identity-grant-card ${reveal.status === "pending" ? "is-pending" : "is-granted"}`}>
      <div className="identity-grant-heading"><span className="identity-grant-icon">{reveal.status === "pending" ? <LockKeyhole size={16} /> : <ShieldCheck size={16} />}</span><div><h3>{reveal.status === "pending" ? "Choose who can see your identity" : "Your identity is protected"}</h3><p>{reveal.status === "pending" ? "Your identity is hidden from everyone until you choose a resolver." : `Only ${reveal.resolverName ?? selectedResolver?.name ?? "your chosen resolver"} can see your identity.`}</p></div></div>
      {reveal.status === "granted" && <div className="identity-grant-current"><UserRound size={15} /><span><b>{reveal.resolverName ?? selectedResolver?.name ?? "Chosen resolver"}</b><small>{selectedResolver?.component ?? reveal.resolverTitle ?? "Resolver"}{selectedResolver?.title ? ` · ${selectedResolver.title}` : ""}</small></span></div>}
      <Button type="button" variant={reveal.status === "pending" ? "primary" : "secondary"} onClick={openPicker}>{reveal.status === "pending" ? "Choose a resolver" : "Change resolver"}</Button>
    </section>
    {isOpen && <div className="ownership-dialog-backdrop identity-grant-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsOpen(false); }}>
      <section className="ownership-dialog identity-grant-dialog" role="dialog" aria-modal="true" aria-labelledby="identity-grant-title" aria-describedby="identity-grant-description">
        <div className="panel-heading"><div><h3 id="identity-grant-title">{reveal.status === "pending" ? "Choose a resolver" : "Change who can see your identity"}</h3><p id="identity-grant-description">Choose an active resolver from a component currently handling this case. Your choice is private to you.</p></div><Button type="button" variant="ghost" aria-label="Close resolver selection" onClick={() => setIsOpen(false)}><X size={17} /></Button></div>
        {reveal.resolvers.length ? <div className="field-block"><label htmlFor="identity-grant-resolver">Resolver</label><select id="identity-grant-resolver" autoFocus value={resolverUserId} onChange={(event) => setResolverUserId(event.target.value)}><option value="">Choose a resolver</option>{reveal.resolvers.map((resolver) => <option key={`${resolver.componentId}-${resolver.id}`} value={resolver.id}>{resolver.name} · {resolver.title} · {resolver.component}</option>)}</select></div> : <p className="identity-grant-empty" role="status">No active resolvers are available yet. You can choose after the case has an active resolver team.</p>}
        <p className="identity-grant-note"><ShieldCheck size={15} /> Changing your choice immediately removes the previous resolver’s access. You must keep one resolver selected.</p>
        {grant.error && <p className="workflow-form-error" role="alert">{grant.error.message}</p>}
        <div className="ownership-dialog-footer"><Button type="button" variant="secondary" onClick={() => setIsOpen(false)}>Cancel</Button><Button type="button" onClick={saveChoice} disabled={!resolverUserId || grant.isPending}>{grant.isPending ? "Saving…" : reveal.status === "pending" ? "Confirm choice" : "Replace resolver"}<Check size={14} /></Button></div>
      </section>
    </div>}
  </>;
}
