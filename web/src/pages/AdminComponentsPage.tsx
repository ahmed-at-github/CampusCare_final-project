import { useEffect, useMemo, useState, type ReactElement } from "react";
import { ArrowRightLeft, Building2, ChevronDown, ChevronRight, CircleAlert, Pencil, Plus, Search, ShieldCheck, Trash2, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { COMPONENT_MEMBER_ROLE } from "@cmp3/shared";
import { AdminDialog, AdminField, AdminNotice, AdminUserPicker } from "./AdminControls";
import { memberRoleLabel, useAdminData, type AdminComponent, type AdminMember, type MemberRole } from "./adminData";

type Tab = "directory" | "vacant";
type Editor = "component" | "member" | "rule" | "reassign" | "handover" | "remove-component" | "remove-member" | "remove-rule" | null;
const memberRoles: MemberRole[] = [COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER, COMPONENT_MEMBER_ROLE.RESOLVER];

export function AdminComponentsPage() {
  const { data, run, pending } = useAdminData();
  const [tab, setTab] = useState<Tab>("directory");
  const [layerId, setLayerId] = useState("academic");
  const [selectedId, setSelectedId] = useState("cse");
  const [search, setSearch] = useState("");
  const [expandedComponentIds, setExpandedComponentIds] = useState<string[]>([]);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [editor, setEditor] = useState<Editor>(null);
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [targetLayerId, setTargetLayerId] = useState("academic");
  const [parentId, setParentId] = useState("");
  const [rank, setRank] = useState("10");
  const [userId, setUserId] = useState("");
  const [memberRole, setMemberRole] = useState<MemberRole>(COMPONENT_MEMBER_ROLE.RESOLVER);
  const [title, setTitle] = useState("");
  const [fromRole, setFromRole] = useState<MemberRole>(COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER);
  const [toRole, setToRole] = useState<MemberRole>(COMPONENT_MEMBER_ROLE.RESOLVER);
  const [caseId, setCaseId] = useState("");
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (data.layers.length && !data.layers.some((item) => item.id === layerId)) {
      const firstLayer = data.layers[0]!;
      setLayerId(firstLayer.id);
      setTargetLayerId(firstLayer.id);
      setSelectedId(data.components.find((item) => item.layerId === firstLayer.id)?.id ?? "");
    }
  }, [data.layers, data.components, layerId]);

  const selected = data.components.find((component) => component.id === selectedId);
  useEffect(() => {
    const ancestors: string[] = [];
    let parentId = data.components.find((component) => component.id === selectedId)?.parentId;
    while (parentId && !ancestors.includes(parentId)) {
      ancestors.push(parentId);
      parentId = data.components.find((component) => component.id === parentId)?.parentId;
    }
    if (ancestors.length) setExpandedComponentIds((ids) => ancestors.every((id) => ids.includes(id)) ? ids : [...new Set([...ids, ...ancestors])]);
  }, [data.components, selectedId]);
  const layer = data.layers.find((item) => item.id === layerId);
  const selectedMembers = data.members.filter((member) => member.componentId === selectedId);
  const selectedRules = data.rules.filter((rule) => rule.componentId === selectedId);
  const layerComponents = useMemo(() => data.components.filter((component) => component.layerId === layerId), [data.components, layerId]);
  const searchTerm = search.trim().toLowerCase();
  const matchingComponentIds = useMemo(() => {
    if (!searchTerm) return new Set(layerComponents.map((component) => component.id));
    const ids = new Set<string>();
    for (const component of layerComponents) {
      if (!component.name.toLowerCase().includes(searchTerm)) continue;
      let current: AdminComponent | undefined = component;
      while (current && !ids.has(current.id)) {
        ids.add(current.id);
        current = layerComponents.find((item) => item.id === current?.parentId);
      }
    }
    return ids;
  }, [layerComponents, searchTerm]);
  const rootComponents = layerComponents.filter((component) => !component.parentId || !layerComponents.some((item) => item.id === component.parentId));
  const pendingCases = data.vacantCases;
  const currentCase = data.vacantCases.find((item) => item.id === caseId);
  const eligibleReplacements = editor === "handover" ? data.members.filter((member) => member.componentId === selectedId && member.id !== editingId && member.role === COMPONENT_MEMBER_ROLE.RESOLVER && data.users.find((user) => user.id === member.userId)?.active) : [];
  const eligibleOwners = currentCase ? data.members.filter((member) => member.componentId === currentCase.componentId && member.role === COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER && data.users.find((user) => user.id === member.userId)?.active) : [];

  function open(next: Editor, id = "") {
    setError(""); setEditingId(id); setEditor(next);
    if (next === "component") {
      const component = data.components.find((item) => item.id === id);
      setName(component?.name ?? ""); setTargetLayerId(component?.layerId ?? layerId); setParentId(component?.parentId ?? ""); setRank(String(component?.rank ?? 10));
    }
    if (next === "member") {
      const member = data.members.find((item) => item.id === id);
      setUserId(member?.userId ?? ""); setMemberRole(member?.role ?? COMPONENT_MEMBER_ROLE.RESOLVER); setTitle(member?.title ?? "");
    }
    if (next === "rule") {
      const rule = data.rules.find((item) => item.id === id);
      setFromRole(rule?.from ?? COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER); setToRole(rule?.to ?? COMPONENT_MEMBER_ROLE.RESOLVER);
    }
    if (next === "reassign") { setCaseId(id); setUserId(""); }
    if (next === "handover") setUserId("");
  }
  function close() { setEditor(null); setError(""); }
  function success(message: string) { setFeedback(message); close(); }
  async function perform(method: "POST" | "PATCH" | "DELETE", path: string, body: unknown, message: string): Promise<unknown | null> {
    setError("");
    try { const result = await run(method, path, body); success(message); return result; }
    catch (caught) { setError(caught instanceof Error ? caught.message : "The action could not be completed."); return null; }
  }
  async function saveComponent() {
    const number = Number(rank);
    if (!name.trim() || !Number.isInteger(number) || number < 1) return setError("Enter a component name and positive rank level.");
    const result = await perform(editingId ? "PATCH" : "POST", editingId ? `/components/${editingId}` : "/components", { name: name.trim(), layerId: targetLayerId, parentId: parentId || null, rank: number }, editingId ? "Component updated." : "Component added.");
    if (result && typeof result === "object" && "id" in result && typeof result.id === "string") { setLayerId(targetLayerId); setSelectedId(result.id); }
  }
  async function saveMember() {
    if (!userId || !title.trim()) return setError("Choose a user and enter a title.");
    await perform(editingId ? "PATCH" : "POST", editingId ? `/members/${editingId}` : "/members", { userId, componentId: selectedId, role: memberRole, title: title.trim() }, editingId ? "Membership updated." : "Member added.");
  }
  async function saveRule() {
    await perform(editingId ? "PATCH" : "POST", editingId ? `/rules/${editingId}` : "/rules", { componentId: selectedId, from: fromRole, to: toRole }, editingId ? "Delegation rule updated." : "Delegation rule added.");
  }
  async function remove() {
    if (!editor || !editor.startsWith("remove-")) return;
    const resource = editor.replace("remove-", "");
    const path = resource === "component" ? "components" : resource === "member" ? "members" : "rules";
    await perform("DELETE", `/${path}/${editingId}`, undefined, `${resource[0]?.toUpperCase()}${resource.slice(1)} removed.`);
  }
  async function designateReviewer(member: AdminMember) {
    setFeedback("");
    try { await run("POST", `/members/${member.id}/designate-reviewer`, {}); setFeedback("Appeals reviewer updated."); }
    catch (caught) { setFeedback(`Error: ${caught instanceof Error ? caught.message : "Unable to update appeals reviewer."}`); }
  }
  async function reassign() {
    if (!currentCase || !userId) return setError("Choose an active Senior Resolver.");
    await perform("POST", `/complaints/${encodeURIComponent(currentCase.trackingId)}/reassign-owner`, { targetId: userId }, `${currentCase.trackingId} was reassigned.`);
  }
  async function handover() {
    if (!editingId || !userId) return setError("Choose an active Resolver in this component.");
    await perform("POST", `/members/${editingId}/handover`, { replacementMemberId: userId }, "Senior Resolver handover completed. Open cases are ready for the new Owner.");
  }

  function renderComponent(component: AdminComponent): ReactElement {
    const children = layerComponents.filter((item) => item.parentId === component.id && matchingComponentIds.has(item.id));
    const hasChildren = searchTerm ? children.length > 0 : layerComponents.some((item) => item.parentId === component.id);
    const expanded = Boolean(searchTerm) || expandedComponentIds.includes(component.id);
    return <div className="admin-component-branch" key={component.id}>
      <button type="button" className={`admin-component-row ${selectedId === component.id ? "is-selected" : ""}`} aria-expanded={hasChildren ? expanded : undefined} aria-controls={hasChildren ? `admin-component-children-${component.id}` : undefined} onClick={() => {
        setSelectedId(component.id);
        if (!hasChildren) setDirectoryOpen(false);
        if (hasChildren && !searchTerm) setExpandedComponentIds((ids) => ids.includes(component.id) ? ids.filter((id) => id !== component.id) : [...ids, component.id]);
      }}><span className="admin-component-row-main"><strong>{component.name}</strong><small>{component.parentId ? `Under ${data.components.find((item) => item.id === component.parentId)?.name ?? "parent"}` : "Top level"} · Rank {component.rank}</small></span>{hasChildren && (expanded ? <ChevronDown size={15} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />)}</button>
      {hasChildren && <div id={`admin-component-children-${component.id}`} className="admin-component-children" hidden={!expanded}>{children.map(renderComponent)}</div>}
    </div>;
  }

  const dialogTitle = editor === "component" ? `${editingId ? "Edit" : "Add"} component` : editor === "member" ? `${editingId ? "Edit" : "Add"} member` : editor === "rule" ? `${editingId ? "Edit" : "Add"} delegation rule` : editor === "reassign" ? "Reassign vacant owner" : editor === "handover" ? "Handover Senior Resolver" : "Confirm removal";
  return <main className="page-shell admin-page">
    <div className="page-heading admin-page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />ADMINISTRATION</span><h1>Component directory</h1><p>Manage the structure and people who route and resolve cases.</p></div><span className="admin-preview-pill">Live directory</span></div>
    {feedback && <AdminNotice tone={feedback.startsWith("Error:") ? "error" : "success"}>{feedback}</AdminNotice>}
    <div className="admin-tabs" role="tablist" aria-label="Component administration"><button type="button" role="tab" aria-selected={tab === "directory"} className={tab === "directory" ? "is-active" : ""} onClick={() => setTab("directory")}>Directory</button><button type="button" role="tab" aria-selected={tab === "vacant"} className={tab === "vacant" ? "is-active" : ""} onClick={() => setTab("vacant")}>Vacant owner cases <span>{pendingCases.length}</span></button></div>
    {tab === "directory" ? <div className="admin-directory-layout">
      <section className="panel admin-tree-panel" aria-label="Layers and components"><div className="admin-section-head"><div><h2>Layers & components</h2><p>Higher rank levels outrank lower ones.</p></div><button type="button" className="admin-tree-toggle" aria-label={`${directoryOpen ? "Collapse" : "Expand"} layers and components`} aria-expanded={directoryOpen} aria-controls="admin-tree-content" onClick={() => setDirectoryOpen((open) => !open)}><ChevronDown size={18} aria-hidden="true" /></button></div>
        <div id="admin-tree-content" className={`admin-tree-content${directoryOpen ? "" : " is-collapsed"}`}>
        <div className="admin-layer-list">{data.layers.map((item) => <button type="button" key={item.id} className={`admin-layer-button ${layerId === item.id ? "is-selected" : ""}`} onClick={() => { setLayerId(item.id); setSelectedId(data.components.find((component) => component.layerId === item.id)?.id ?? ""); setSearch(""); }}><Building2 size={15} />{item.name}<span>{data.components.filter((component) => component.layerId === item.id).length}</span></button>)}</div>
        <label className="admin-search"><Search size={15} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a component" aria-label="Find a component" /></label>
        <div className="admin-tree-list">{matchingComponentIds.size ? rootComponents.filter((component) => matchingComponentIds.has(component.id)).map(renderComponent) : <div className="admin-empty">No components match this search.</div>}</div>
        <Button className="admin-full-button" onClick={() => open("component")}><Plus size={15} /> Add component</Button>
        </div>
      </section>
      <div className="admin-detail-column">{selected ? <>
        <section className="panel"><div className="admin-component-heading"><div><span className="admin-kicker">{layer?.name} / {selected.parentId ? "Child component" : "Top level"}</span><h2>{selected.name}</h2><p>Rank {selected.rank} {selected.parentId && `· Reports to ${data.components.find((item) => item.id === selected.parentId)?.name}`}</p></div><div className="admin-heading-actions"><Button variant="secondary" onClick={() => open("component", selected.id)}><Pencil size={14} aria-hidden="true" />Edit</Button><Button variant="secondary" onClick={() => open("remove-component", selected.id)}><Trash2 size={14} aria-hidden="true" />Remove</Button></div></div><AdminNotice>Rank is used to decide the overall Owner when a case is shared across components. Changes here affect future ownership decisions.</AdminNotice></section>
        <section className="panel"><div className="admin-section-head"><div><h2>Members</h2><p>One Senior Resolver can lead this component.</p></div><Button variant="secondary" onClick={() => open("member")}><Plus size={14} /> Member</Button></div><div className="admin-member-list">{selectedMembers.length ? selectedMembers.map((member) => { const person = data.users.find((item) => item.id === member.userId); return <div className="admin-member-row" key={member.id}><span className="admin-avatar">{person?.name.slice(0, 1) ?? "?"}</span><div className="admin-member-info"><strong>{person?.name ?? "Unknown user"}</strong><small>{member.title} · {memberRoleLabel[member.role]}</small>{member.appealsReviewer && <span className="admin-small-badge">Appeals reviewer</span>}</div><div className="admin-row-actions"><Button variant="secondary" onClick={() => void designateReviewer(member)} disabled={member.appealsReviewer || pending}><ShieldCheck size={14} aria-hidden="true" />Designate</Button>{member.role === COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER && <Button variant="secondary" onClick={() => open("handover", member.id)}><ArrowRightLeft size={14} aria-hidden="true" />Handover</Button>}<Button variant="secondary" onClick={() => open("member", member.id)}><Pencil size={14} aria-hidden="true" />Edit</Button><Button variant="secondary" onClick={() => open("remove-member", member.id)} aria-label={`Remove ${person?.name ?? "member"}`}><Trash2 size={14} aria-hidden="true" /><span className="admin-remove-label">Remove</span></Button></div></div>; }) : <div className="admin-empty"><Users size={22} /><strong>No members yet</strong><span>Add a Senior Resolver before routing cases here.</span></div>}</div></section>
        <section className="panel"><div className="admin-section-head"><div><h2>Delegation rules</h2><p>Only listed role pairs may delegate tasks.</p></div><Button variant="secondary" onClick={() => open("rule")}><Plus size={14} /> Rule</Button></div><div className="admin-rule-list">{selectedRules.length ? selectedRules.map((rule) => <div className="admin-rule-row" key={rule.id}><ShieldCheck size={17} /><span><strong>{memberRoleLabel[rule.from]}</strong><small>may delegate to {memberRoleLabel[rule.to]}</small></span><div className="admin-row-actions"><Button variant="secondary" onClick={() => open("rule", rule.id)}><Pencil size={14} aria-hidden="true" />Edit</Button><Button variant="secondary" onClick={() => open("remove-rule", rule.id)} aria-label="Remove delegation rule"><Trash2 size={14} aria-hidden="true" /><span className="admin-remove-label">Remove</span></Button></div></div>) : <div className="admin-empty">No delegation rule. Delegation is unavailable for this component.</div>}</div></section>
      </> : <section className="panel admin-empty-detail"><Building2 size={24} /><h2>Select a component</h2><p>Choose one from the directory to review its members and rules.</p></section>}</div>
    </div> : <section className="panel admin-vacant-panel"><div className="admin-section-head"><div><h2>Cases needing an Owner</h2><p>Admin can see routing metadata only. Case details and student identity are hidden.</p></div><span className="admin-count">{pendingCases.length} pending</span></div><AdminNotice>Choose an active Senior Resolver in the case’s current component. Reassignment returns the case to Triaged.</AdminNotice><div className="admin-vacant-list">{pendingCases.length ? pendingCases.map((item) => <div className="admin-vacant-row" key={item.id}><div><strong>{item.trackingId}</strong><span>{data.components.find((component) => component.id === item.componentId)?.name}</span></div><div className="admin-vacant-meta"><span>{item.status}</span><span>Due {item.dueDate ? new Date(item.dueDate).toLocaleDateString() : "not set"}</span></div><Button onClick={() => open("reassign", item.id)}>Reassign owner</Button></div>) : <div className="admin-empty"><CircleAlert size={22} /><strong>No vacant owner cases</strong><span>Cases needing reassignment will appear here.</span></div>}</div></section>}
    {editor && <AdminDialog title={dialogTitle} description={editor === "reassign" ? "Only routing metadata is shown to Admin." : undefined} onClose={close} footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button disabled={pending} onClick={editor === "component" ? saveComponent : editor === "member" ? saveMember : editor === "rule" ? saveRule : editor === "reassign" ? reassign : editor === "handover" ? handover : remove}>{editor.startsWith("remove") ? "Remove" : editor === "reassign" ? "Reassign owner" : editor === "handover" ? "Complete handover" : "Save changes"}</Button></>}>
      {editor === "component" && <><AdminField label="Component name"><input value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. CSE Department" /></AdminField><AdminField label="Layer"><select value={targetLayerId} onChange={(event) => { setTargetLayerId(event.target.value); setParentId(""); }}>{data.layers.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></AdminField><AdminField label="Parent component" hint="Leave blank for a top-level component."><select value={parentId} onChange={(event) => setParentId(event.target.value)}><option value="">No parent</option>{data.components.filter((item) => item.layerId === targetLayerId && item.id !== editingId).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></AdminField><AdminField label="Rank level" hint="A higher number outranks a lower number."><input type="number" min="1" step="1" value={rank} onChange={(event) => setRank(event.target.value)} /></AdminField></>}
      {editor === "member" && <><AdminField label="User"><AdminUserPicker users={data.users} value={userId} onChange={setUserId} /></AdminField><AdminField label="Membership role"><select value={memberRole} onChange={(event) => setMemberRole(event.target.value as MemberRole)}>{memberRoles.map((role) => <option value={role} key={role}>{memberRoleLabel[role]}</option>)}</select></AdminField><AdminField label="Title"><input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Chairman" /></AdminField><AdminNotice>Admin users cannot be members. A component may have only one Senior Resolver.</AdminNotice></>}
      {editor === "rule" && <><AdminField label="From role"><select value={fromRole} onChange={(event) => setFromRole(event.target.value as MemberRole)}>{memberRoles.map((role) => <option value={role} key={role}>{memberRoleLabel[role]}</option>)}</select></AdminField><AdminField label="To role"><select value={toRole} onChange={(event) => setToRole(event.target.value as MemberRole)}>{memberRoles.map((role) => <option value={role} key={role}>{memberRoleLabel[role]}</option>)}</select></AdminField></>}
      {editor === "handover" && <><AdminNotice>The replacement must already be an active Resolver in this component. The handover promotes them and resets open cases to Triaged.</AdminNotice><AdminField label="Replacement"><select value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">Choose a Resolver</option>{eligibleReplacements.map((member) => <option key={member.id} value={member.id}>{data.users.find((user) => user.id === member.userId)?.name} · {member.title}</option>)}</select></AdminField>{!eligibleReplacements.length && <AdminNotice tone="error">Add an active Resolver to this component first.</AdminNotice>}</>}
      {editor === "reassign" && currentCase && <><div className="admin-case-summary"><strong>{currentCase.trackingId}</strong><span>{data.components.find((item) => item.id === currentCase.componentId)?.name} · {currentCase.status} · Due {currentCase.dueDate ? new Date(currentCase.dueDate).toLocaleDateString() : "not set"}</span></div><AdminField label="New Owner"><select value={userId} onChange={(event) => setUserId(event.target.value)}><option value="">Choose a Senior Resolver</option>{eligibleOwners.map((member) => <option value={member.userId} key={member.id}>{data.users.find((item) => item.id === member.userId)?.name} · {member.title}</option>)}</select></AdminField>{!eligibleOwners.length && <AdminNotice tone="error">No active Senior Resolver is available. Add one to this component before reassigning.</AdminNotice>}</>}
      {editor.startsWith("remove") && <AdminNotice>Remove this {editor.replace("remove-", "")}? Related cases and required memberships are protected.</AdminNotice>}
      {error && <AdminNotice tone="error">{error}</AdminNotice>}
    </AdminDialog>}
  </main>;
}
