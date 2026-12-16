import { useMemo, useState } from "react";
import { ArrowRight, ArrowUpRight, UserRound, Users } from "lucide-react";
import { type complaintDetailResponseSchema } from "@cmp3/shared";
import { z } from "zod";
import { useDelegateComplaint, useEscalateComplaint, useForwardComplaint, useOwnershipOptions, useReassignComplaintTask, useShareComplaint } from "../../hooks/complaints";
import { PriorityDeadlineFields, priorityDeadlineDraft, parsePriorityDeadline } from "./PriorityDeadlineFields";
import { Button } from "../ui/button";

type ComplaintDetail = z.infer<typeof complaintDetailResponseSchema>;
type Action = "delegate" | "forward" | "escalate" | "share" | null;
type ShareCategory = "Academic" | "Administration";

export function ComplaintOwnershipPreview({ trackingId, complaint }: { trackingId: string; complaint: ComplaintDetail }) {
  const [action, setAction] = useState<Action>(null);
  const [resolverId, setResolverId] = useState("");
  const [componentId, setComponentId] = useState("");
  const [sharedComponentIds, setSharedComponentIds] = useState<string[]>([]);
  const [shareCategory, setShareCategory] = useState<ShareCategory>(complaint.category === "Administration" ? "Administration" : "Academic");
  const [deadlineDraft, setDeadlineDraft] = useState(() => priorityDeadlineDraft(complaint));
  const deadline = parsePriorityDeadline(deadlineDraft);
  const resuming = ["Reopened", "Appealed"].includes(complaint.status);
  const [taskResolvers, setTaskResolvers] = useState<Record<string, string>>({});
  const optionsQuery = useOwnershipOptions(trackingId, complaint.canManageOwnership);
  const delegate = useDelegateComplaint(trackingId);
  const reassign = useReassignComplaintTask(trackingId);
  const forward = useForwardComplaint(trackingId);
  const escalate = useEscalateComplaint(trackingId);
  const share = useShareComplaint(trackingId);
  const components = optionsQuery.data?.components ?? [];
  const currentComponent = components.find((component) => component.id === complaint.componentId);
  const delegateResolvers = currentComponent?.resolvers ?? [];
  const parent = currentComponent?.parentComponentId ? components.find((component) => component.id === currentComponent.parentComponentId) : undefined;
  const includedComponentIds = useMemo(() => new Set([complaint.componentId, ...complaint.tasks.map((task) => task.componentId)].filter((id): id is string => Boolean(id))), [complaint.componentId, complaint.tasks]);
  const forwardTargets = components.filter((component) => component.id !== complaint.componentId && component.seniorResolverId && (complaint.category === "Not sure" || component.category === complaint.category));
  const shareTargets = components.filter((component) => !includedComponentIds.has(component.id) && component.seniorResolverId);
  const selectedShareTargets = shareTargets.filter((component) => sharedComponentIds.includes(component.id));
  const visibleShareTargets = shareTargets.filter((component) => component.category === shareCategory);
  const isDelegatable = ["Triaged", "Reopened", "Appealed"].includes(complaint.status);
  const pending = delegate.isPending || reassign.isPending || forward.isPending || escalate.isPending || share.isPending;
  const error = delegate.error ?? reassign.error ?? forward.error ?? escalate.error ?? share.error;

  function openAction(next: Exclude<Action, null>) {
    setDeadlineDraft(priorityDeadlineDraft(complaint));
    setResolverId("");
    setComponentId("");
    setSharedComponentIds([]);
    setAction(next);
  }

  function applyAction() {
    if (action === "delegate" && resolverId) {
      if (resuming && !deadline.success) return;
      delegate.mutate({ resolverId, ...(resuming && deadline.success ? deadline.data : {}) }, { onSuccess: () => setAction(null) });
    } else if (action === "forward" && componentId) {
      forward.mutate({ componentId }, { onSuccess: () => setAction(null) });
    } else if (action === "escalate") {
      escalate.mutate(undefined, { onSuccess: () => setAction(null) });
    } else if (action === "share" && sharedComponentIds.length) {
      share.mutate({ componentIds: sharedComponentIds }, { onSuccess: () => setAction(null) });
    }
  }

  const ownerLabel = complaint.ownerName
    ? `${complaint.ownerName} · ${complaint.ownerRole}${complaint.ownerMemberRole ? ` · ${complaint.ownerMemberRole.replaceAll("_", " ")}` : ""}`
    : complaint.ownerRole;
  return <section className="panel ownership-preview">
    <div className="panel-heading"><div><h2>Ownership and tasks</h2><p>Transfer responsibility or coordinate work across components</p></div><Users size={16} /></div>
    <div className="ownership-owner-row"><span><small>Overall owner</small><strong>{ownerLabel}</strong></span><ArrowUpRight size={17} /></div>
    {complaint.canManageOwnership && <>
      {optionsQuery.isLoading && <p className="muted-copy">Loading component assignments…</p>}
      {optionsQuery.error && <p className="workflow-form-error" role="alert">{optionsQuery.error.message}</p>}
      <div className="ownership-actions">
        <Button variant="secondary" onClick={() => openAction("delegate")} disabled={!isDelegatable || complaint.identitySelectionRequired || optionsQuery.isLoading || optionsQuery.isError || delegateResolvers.length === 0}><UserRound size={15} aria-hidden="true" /> Delegate</Button>
        <Button variant="secondary" onClick={() => openAction("forward")} disabled={optionsQuery.isLoading}><ArrowRight size={15} aria-hidden="true" /> Forward</Button>
        <Button variant="secondary" onClick={() => openAction("escalate")} disabled={optionsQuery.isLoading || !parent?.seniorResolverId} title={!parent?.seniorResolverId ? "No higher component with an active Senior Resolver is available." : undefined}><ArrowUpRight size={15} aria-hidden="true" /> Escalate</Button>
        <Button onClick={() => openAction("share")} disabled={optionsQuery.isLoading || shareTargets.length === 0 || !["Triaged", "Assigned"].includes(complaint.status)}><Users size={14} /> Share + Subtasks</Button>
      </div>
      {!isDelegatable && <p className="ownership-help">Delegation is available when the complaint is Triaged, Reopened, or Appealed. Current status: {complaint.status}.</p>}
      {complaint.identitySelectionRequired && <p className="ownership-help">Anonymous participants must choose a resolver before work can be delegated or started.</p>}
      {optionsQuery.isLoading && <p className="ownership-help">Delegate will be available after resolver assignments finish loading.</p>}
      {!optionsQuery.isLoading && !optionsQuery.isError && isDelegatable && delegateResolvers.length === 0 && <p className="ownership-help">No eligible active resolver is configured for delegation in this component. Ask an administrator to review its delegation rules and members.</p>}
      {!parent?.seniorResolverId && <p className="ownership-help">This component has no higher component with an active Senior Resolver.</p>}
      {complaint.tasks.length > 0 && <div className="ownership-task-list"><div className="ownership-subheading"><b>Task assignments</b><small>{complaint.tasks.length} {complaint.tasks.length === 1 ? "task" : "tasks"}</small></div>{complaint.tasks.map((task) => {
        const component = components.find((item) => item.id === task.componentId);
        const selectedResolver = taskResolvers[task.id] ?? "";
        return <article className="ownership-task" key={task.id}><div className="ownership-task-heading"><strong>{task.component}</strong><span>{task.status}</span></div><p>Current assignee: {task.assigneeName ? `${task.assigneeName}${task.assigneeTitle ? ` · ${task.assigneeTitle}` : ""}${task.assigneeMemberRole ? ` · ${task.assigneeMemberRole.replaceAll("_", " ")}` : ""}` : "No resolver assigned"}</p><label>Assign resolver<select value={selectedResolver} onChange={(event) => setTaskResolvers((current) => ({ ...current, [task.id]: event.target.value }))}><option value="">Choose resolver</option>{component?.resolvers.map((resolver) => <option key={resolver.id} value={resolver.id}>{resolver.name} · {resolver.title} · {resolver.memberRole.replaceAll("_", " ")}</option>)}</select></label><Button variant="secondary" disabled={!selectedResolver || pending} onClick={() => reassign.mutate({ taskId: task.id, resolverId: selectedResolver }, { onSuccess: () => setTaskResolvers((current) => ({ ...current, [task.id]: "" })) })}>Reassign task</Button></article>;
      })}</div>}
    </>}
    {error && <p className="workflow-form-error" role="alert">{error.message}</p>}
    {action && <div className="ownership-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setAction(null); }}><section className="ownership-dialog" role="dialog" aria-modal="true" aria-labelledby="ownership-dialog-title"><div className="panel-heading"><div><h3 id="ownership-dialog-title">{{ delegate: "Delegate a task", forward: "Forward complaint", escalate: "Escalate complaint", share: "Share and create subtasks" }[action]}</h3><p>Choose where responsibility should move.</p></div><Button variant="ghost" aria-label="Close dialog" onClick={() => setAction(null)}>×</Button></div>
      {action === "delegate" && <><div className="ownership-dialog-field"><label htmlFor="delegate-resolver">Resolver</label><select id="delegate-resolver" className="ownership-resolver-select" value={resolverId} onChange={(event) => setResolverId(event.target.value)} disabled={pending || delegateResolvers.length === 0} autoFocus><option value="">Choose an active resolver</option>{delegateResolvers.map((resolver) => <option key={resolver.id} value={resolver.id}>{resolver.name} · {resolver.title} · {resolver.memberRole.replaceAll("_", " ")}</option>)}</select><small>{delegateResolvers.length} eligible {delegateResolvers.length === 1 ? "resolver" : "resolvers"} · Delegation follows this component’s configured role rules.</small></div>{resuming && <PriorityDeadlineFields id="ownership" value={deadlineDraft} onChange={setDeadlineDraft} disabled={pending} />}</>}
      {action === "forward" && <label className="ownership-dialog-field">Receiving component<select value={componentId} onChange={(event) => setComponentId(event.target.value)}><option value="">Choose a component</option>{forwardTargets.map((component) => <option key={component.id} value={component.id}>{component.name} · {component.seniorResolverTitle}</option>)}</select><small>The receiving component’s Senior Resolver becomes Owner.</small></label>}
      {action === "escalate" && <div className="ownership-dialog-note">Ownership moves to {parent?.name} and the previous Owner keeps read-only access.</div>}
      {action === "share" && <div className="ownership-share-picker">
        <div className="ownership-share-filters" role="group" aria-label="Filter components by category">
          {(["Academic", "Administration"] as const).map((category) => <button key={category} type="button" className={shareCategory === category ? "ownership-share-filter is-active" : "ownership-share-filter"} aria-pressed={shareCategory === category} onClick={() => setShareCategory(category)}>{category}</button>)}
        </div>
        {selectedShareTargets.length > 0 && <section className="ownership-share-selected" aria-label="Selected components">
          <h4>Selected components</h4>
          {(["Academic", "Administration"] as const).map((category) => {
            const categorySelections = selectedShareTargets.filter((component) => component.category === category);
            return categorySelections.length > 0 && <div className="ownership-share-selected-group" key={category}>
              <strong>{category}</strong>
              {categorySelections.map((component) => <span className="ownership-share-selected-item" key={component.id}>{component.name}<button type="button" aria-label={`Remove ${component.name}`} onClick={() => setSharedComponentIds((current) => current.filter((id) => id !== component.id))}>×</button></span>)}
            </div>;
          })}
        </section>}
        <fieldset className="ownership-share-options"><legend>{shareCategory} components</legend>{visibleShareTargets.length ? visibleShareTargets.map((component) => <label key={component.id}><input type="checkbox" checked={sharedComponentIds.includes(component.id)} onChange={(event) => setSharedComponentIds((current) => event.target.checked ? [...current, component.id] : current.filter((id) => id !== component.id))} /><span>{component.name}<small>{component.seniorResolverTitle} · rank {component.rankLevel}</small></span></label>) : <p className="ownership-share-empty">No additional {shareCategory} components have an active Senior Resolver.</p>}</fieldset>
        <p className="ownership-owner-preview">The complaint keeps its original category. Each component’s Senior Resolver is assigned, and the highest-ranked involved Senior Resolver becomes Owner.</p>
      </div>}
      <div className="ownership-dialog-footer"><Button variant="secondary" onClick={() => setAction(null)}>Cancel</Button><Button onClick={applyAction} disabled={pending || action === "delegate" && (!resolverId || resuming && !deadline.success) || action === "forward" && !componentId || action === "share" && !sharedComponentIds.length}>{pending ? "Saving…" : "Confirm change"}</Button></div>
    </section></div>}
    {!complaint.canManageOwnership && <p className="ownership-help">Only the complaint Owner can delegate work or change task assignments. Contact the Owner if this task needs to be reassigned.</p>}
    {!complaint.canManageOwnership && complaint.tasks.length > 0 && <div className="ownership-task-list"><div className="ownership-subheading"><b>Component tasks</b></div>{complaint.tasks.map((task) => <article className="ownership-task" key={task.id}><div className="ownership-task-heading"><strong>{task.component}</strong><span>{task.status}</span></div><p>{task.assigneeName ? `${task.assigneeName}${task.assigneeTitle ? ` · ${task.assigneeTitle}` : ""}${task.assigneeMemberRole ? ` · ${task.assigneeMemberRole.replaceAll("_", " ")}` : ""}` : task.assigneeRole ?? "No resolver assigned"}</p></article>)}</div>}
  </section>;
}
