import { useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, ChevronDown, Pencil, Plus, Search, SlidersHorizontal, UserCheck, Users, UserX } from "lucide-react";
import { Button } from "../components/ui/button";
import { COMPONENT_MEMBER_ROLE, MOCK_USER_ROLE, SYSTEM_ROLE, type MockUserRole } from "@cmp3/shared";
import { AdminDialog, AdminField, AdminNotice } from "./AdminControls";
import { memberRoleLabel, systemRoleLabel, useAdminData, type AdminUser, type MemberRole, type SystemRole } from "./adminData";

type MembershipFilter = "all" | "none" | "any" | MemberRole;
const PAGE_SIZE = 20;

function appRoleFor(user: AdminUser, memberships?: Set<MemberRole>): MockUserRole {
  if (user.role === SYSTEM_ROLE.ADMIN) return MOCK_USER_ROLE.ADMIN;
  if (user.role === SYSTEM_ROLE.CCM) return MOCK_USER_ROLE.CCM;
  if (memberships?.has(COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER)) return MOCK_USER_ROLE.OWNER;
  if (memberships?.has(COMPONENT_MEMBER_ROLE.RESOLVER)) return MOCK_USER_ROLE.ASSIGNED_RESOLVER;
  return MOCK_USER_ROLE.STUDENT;
}

export function AdminUsersPage() {
  const { data, run, pending } = useAdminData();
  const [query, setQuery] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [roleFilter, setRoleFilter] = useState<SystemRole | "all">("all");
  const [appRoleFilter, setAppRoleFilter] = useState<MockUserRole | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "inactive">("all");
  const [facultyFilter, setFacultyFilter] = useState("all");
  const [departmentFilter, setDepartmentFilter] = useState("all");
  const [membershipFilter, setMembershipFilter] = useState<MembershipFilter>("all");
  const [componentFilter, setComponentFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<SystemRole>(SYSTEM_ROLE.USER);
  const [departmentId, setDepartmentId] = useState("");
  const [facultyId, setFacultyId] = useState("");
  const [active, setActive] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [password, setPassword] = useState("");
  const [generatePassword, setGeneratePassword] = useState(true);
  const [createdPassword, setCreatedPassword] = useState("");

  const academicComponents = data.components.filter((item) => data.layers.find((layer) => layer.id === item.layerId)?.name === "Academic");
  const facultyComponents = academicComponents.filter((item) => !item.parentId && item.name.startsWith("Faculty"));
  const departmentComponents = academicComponents.filter((item) => item.parentId && (facultyFilter === "all" || item.parentId === facultyFilter));
  const membershipsByUser = useMemo(() => {
    const memberships = new Map<string, Set<MemberRole>>();
    for (const member of data.members) {
      const roles = memberships.get(member.userId) ?? new Set<MemberRole>();
      roles.add(member.role);
      memberships.set(member.userId, roles);
    }
    return memberships;
  }, [data.members]);
  const memberComponentsByUser = useMemo(() => {
    const components = new Map<string, Map<string, MemberRole>>();
    for (const member of data.members) {
      const roles = components.get(member.userId) ?? new Map<string, MemberRole>();
      roles.set(member.componentId, member.role);
      components.set(member.userId, roles);
    }
    return components;
  }, [data.members]);
  const visibleUsers = useMemo(() => data.users.filter((user) => {
    const memberships = membershipsByUser.get(user.id);
    const selectedComponentRole = componentFilter === "all" ? undefined : memberComponentsByUser.get(user.id)?.get(componentFilter);
    const matchesMembership = membershipFilter === "all"
      || (membershipFilter === "none" ? !memberships?.size
        : membershipFilter === "any" ? Boolean(memberships?.size)
          : componentFilter === "all" ? Boolean(memberships?.has(membershipFilter)) : selectedComponentRole === membershipFilter);
    return `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase())
      && (roleFilter === "all" || user.role === roleFilter)
      && (appRoleFilter === "all" || appRoleFor(user, memberships) === appRoleFilter)
      && (statusFilter === "all" || user.active === (statusFilter === "active"))
      && (facultyFilter === "all" || user.facultyId === facultyFilter)
      && (departmentFilter === "all" || user.departmentId === departmentFilter)
      && matchesMembership
      && (componentFilter === "all" || Boolean(selectedComponentRole));
  }), [data.users, membershipsByUser, memberComponentsByUser, query, roleFilter, appRoleFilter, statusFilter, facultyFilter, departmentFilter, membershipFilter, componentFilter]);
  const activeFilterCount = [roleFilter, appRoleFilter, statusFilter, facultyFilter, departmentFilter, membershipFilter, componentFilter].filter((value) => value !== "all").length;
  const pageCount = Math.max(1, Math.ceil(visibleUsers.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pagedUsers = visibleUsers.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const hasFilters = Boolean(query.trim()) || activeFilterCount > 0;
  const memberCount = (id: string) => data.members.filter((item) => item.userId === id).length;

  function clearFilters() {
    setQuery(""); setRoleFilter("all"); setAppRoleFilter("all"); setStatusFilter("all"); setFacultyFilter("all"); setDepartmentFilter("all"); setMembershipFilter("all"); setComponentFilter("all"); setPage(1);
  }

  function openEditor(user?: AdminUser) {
    setEditingId(user?.id ?? ""); setName(user?.name ?? ""); setEmail(user?.email ?? ""); setRole(user?.role ?? SYSTEM_ROLE.USER);
    setDepartmentId(user?.departmentId ?? ""); setFacultyId(user?.facultyId ?? ""); setActive(user?.active ?? true);
    setPassword(""); setGeneratePassword(true); setError(""); setEditorOpen(true);
  }
  function closeEditor() { setEditorOpen(false); setError(""); }
  async function saveUser() {
    const cleanName = name.trim(); const cleanEmail = email.trim().toLowerCase();
    if (!cleanName) return setError("Enter a name.");
    if (!/^[^\s@]+@ugrad\.iiuc\.ac\.bd$/i.test(cleanEmail)) return setError("Use an institutional email ending in @ugrad.iiuc.ac.bd.");
    if (!editingId && !generatePassword && password.length < 12) return setError("Enter at least 12 characters or generate a password.");
    setError("");
    try {
      const result = await run(editingId ? "PATCH" : "POST", editingId ? `/users/${editingId}` : "/users", { name: cleanName, email: cleanEmail, role, departmentId: departmentId || null, facultyId: facultyId || null, active, ...(!editingId ? { generatePassword, ...(!generatePassword ? { password } : {}) } : {}) });
      const generated = typeof result === "object" && result !== null && "generatedPassword" in result && typeof result.generatedPassword === "string" ? result.generatedPassword : "";
      setCreatedPassword(generated);
      setPassword("");
      closeEditor(); setFeedback(editingId ? `${cleanName} was updated.` : `${cleanName} was added.`);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Unable to save this user."); }
  }
  async function toggleActive(user: AdminUser) {
    setFeedback("");
    try {
      await run("PATCH", `/users/${user.id}`, { name: user.name, email: user.email, role: user.role, departmentId: user.departmentId || null, facultyId: user.facultyId || null, active: !user.active });
      setFeedback(`${user.name} is now ${user.active ? "inactive" : "active"}.`);
    } catch (caught) { setFeedback(`Error: ${caught instanceof Error ? caught.message : "Unable to change account status."}`); }
  }

  return <main className="page-shell admin-page admin-users-page"><div className="page-heading admin-page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />ADMINISTRATION</span><h1>Users & access</h1><p>Manage accounts, system roles, and student affiliations.</p></div><Button onClick={() => openEditor()}><Plus size={16} /> Create user</Button></div>
    <AdminNotice>Admin accounts are separate from case handling. A component member cannot become Admin until their memberships are removed.</AdminNotice>
    {feedback && <AdminNotice tone={feedback.startsWith("Error:") ? "error" : "success"}>{feedback}</AdminNotice>}{createdPassword && <AdminNotice tone="success"><strong>Generated initial password</strong><div className="admin-generated-password">{createdPassword}</div><span>Copy it now and pass it to the user securely. It will disappear when you leave this page.</span><Button variant="secondary" onClick={() => setCreatedPassword("")}>Dismiss</Button></AdminNotice>}
    <section className="panel admin-users-panel"><div className="admin-section-head"><div><h2>User directory</h2><p aria-live="polite">{pagedUsers.length} shown · {visibleUsers.length} matching · {data.users.length} accounts</p></div><span className="admin-preview-pill">Live accounts</span><Button className="admin-user-create-mobile" aria-label="Create user" title="Create user" onClick={() => openEditor()}><Plus size={18} aria-hidden="true" /></Button></div>
      <div className="admin-user-filters">
        <div className="admin-user-filter-toolbar">
          <label className="admin-search"><Search size={16} aria-hidden="true" /><input value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="Search name or email" aria-label="Search users by name or email" /></label>
          <button type="button" className="admin-filter-toggle" aria-expanded={filtersOpen} aria-controls="admin-user-filter-options" onClick={() => setFiltersOpen((open) => !open)}><SlidersHorizontal size={16} aria-hidden="true" />Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}<ChevronDown size={15} aria-hidden="true" /></button>
          {hasFilters && <Button variant="secondary" className="admin-clear-filters" onClick={clearFilters}>Clear filters</Button>}
        </div>
        <div id="admin-user-filter-options" className="admin-user-filter-options" hidden={!filtersOpen}>
          <label>System role<select value={roleFilter} onChange={(event) => { setRoleFilter(event.target.value as SystemRole | "all"); setPage(1); }}><option value="all">All roles</option>{Object.entries(systemRoleLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          <label>App role<select value={appRoleFilter} onChange={(event) => { setAppRoleFilter(event.target.value as MockUserRole | "all"); setPage(1); }}><option value="all">All app roles</option><option value={MOCK_USER_ROLE.STUDENT}>Student</option><option value={MOCK_USER_ROLE.ASSIGNED_RESOLVER}>Assigned Resolver</option><option value={MOCK_USER_ROLE.OWNER}>Owner</option><option value={MOCK_USER_ROLE.CCM}>CCM</option><option value={MOCK_USER_ROLE.ADMIN}>Admin</option></select></label>
          <label>Account status<select value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value as "all" | "active" | "inactive"); setPage(1); }}><option value="all">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></label>
          <label>Faculty<select value={facultyFilter} onChange={(event) => { setFacultyFilter(event.target.value); setDepartmentFilter("all"); setPage(1); }}><option value="all">All faculties</option>{facultyComponents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Department<select value={departmentFilter} onChange={(event) => { setDepartmentFilter(event.target.value); setPage(1); }}><option value="all">All departments</option>{departmentComponents.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label>Component membership<select value={membershipFilter} onChange={(event) => { setMembershipFilter(event.target.value as MembershipFilter); setPage(1); }}><option value="all">All memberships</option><option value="any">Has membership</option><option value="none">No membership</option><option value={COMPONENT_MEMBER_ROLE.RESOLVER}>{memberRoleLabel[COMPONENT_MEMBER_ROLE.RESOLVER]}</option><option value={COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER}>{memberRoleLabel[COMPONENT_MEMBER_ROLE.SENIOR_RESOLVER]}</option></select></label>
          <label>Member of component<select value={componentFilter} onChange={(event) => { setComponentFilter(event.target.value); setPage(1); }}><option value="all">All components</option>{data.layers.filter((layer) => layer.name === "Academic" || layer.name === "Administration").map((layer) => <optgroup key={layer.id} label={layer.name}>{data.components.filter((component) => component.layerId === layer.id).map((component) => <option key={component.id} value={component.id}>{component.name}</option>)}</optgroup>)}</select></label>
        </div>
      </div>
      <div className="admin-user-table-wrap"><table className="admin-user-table"><thead><tr><th>User</th><th>System role</th><th>Affiliation</th><th>Memberships</th><th>Status</th><th>Actions</th></tr></thead><tbody>{pagedUsers.map((user) => <tr key={user.id}><td data-label="User"><div className="admin-table-person"><span className="admin-avatar">{user.name.slice(0, 1)}</span><span><strong>{user.name}</strong><small>{user.email}</small></span></div></td><td data-label="System role"><span className={`admin-role-badge admin-role-${user.role.toLowerCase()}`}>{systemRoleLabel[user.role]}</span></td><td data-label="Affiliation">{user.departmentId ? <span>{data.components.find((item) => item.id === user.departmentId)?.name}<small>{data.components.find((item) => item.id === user.facultyId)?.name}</small></span> : <span className="admin-muted">—</span>}</td><td data-label="Memberships">{memberCount(user.id) ? `${memberCount(user.id)} component${memberCount(user.id) === 1 ? "" : "s"}` : <span className="admin-muted">—</span>}</td><td data-label="Status"><span className={`admin-state-badge ${user.active ? "is-active" : ""}`}>{user.active ? "Active" : "Inactive"}</span></td><td data-label="Actions"><div className="admin-table-actions"><Button variant="secondary" onClick={() => openEditor(user)}>Edit</Button><Button variant="secondary" onClick={() => void toggleActive(user)} disabled={pending}>{user.active ? "Deactivate" : "Activate"}</Button></div></td></tr>)}</tbody></table>{!visibleUsers.length && <div className="admin-empty"><Users size={22} /><strong>No users match</strong><span>{hasFilters ? "Try different filters or clear them to see all accounts." : "No accounts are available yet."}</span>{hasFilters && <Button variant="secondary" onClick={clearFilters}>Clear filters</Button>}</div>}</div>
      <div className="admin-user-mobile-list">{pagedUsers.map((user) => <details className="admin-user-mobile-card" key={user.id}><summary><span className="admin-avatar" aria-hidden="true">{user.name.slice(0, 1)}</span><span className="admin-user-mobile-identity"><strong>{user.name}</strong><small>{user.email}</small><span className="admin-user-mobile-badges"><span className={`admin-role-badge admin-role-${user.role.toLowerCase()}`}>{systemRoleLabel[user.role]}</span><span className={`admin-state-badge ${user.active ? "is-active" : ""}`}>{user.active ? "Active" : "Inactive"}</span></span></span><ChevronDown size={18} className="admin-user-mobile-chevron" aria-hidden="true" /></summary><div className="admin-user-mobile-details"><div><span>Affiliation</span><strong>{user.departmentId ? data.components.find((item) => item.id === user.departmentId)?.name ?? "—" : "—"}</strong>{user.facultyId && <small>{data.components.find((item) => item.id === user.facultyId)?.name}</small>}</div><div><span>Component memberships</span><strong>{memberCount(user.id)}</strong></div><div className="admin-user-mobile-actions"><Button variant="secondary" aria-label={`Edit ${user.name}`} title={`Edit ${user.name}`} onClick={() => openEditor(user)}><Pencil size={18} aria-hidden="true" /></Button><Button variant="secondary" aria-label={`${user.active ? "Deactivate" : "Activate"} ${user.name}`} title={`${user.active ? "Deactivate" : "Activate"} ${user.name}`} onClick={() => void toggleActive(user)} disabled={pending}>{user.active ? <UserX size={18} aria-hidden="true" /> : <UserCheck size={18} aria-hidden="true" />}</Button></div></div></details>)}</div>
      {visibleUsers.length > 0 && <nav className="complaint-pagination admin-user-pagination" aria-label="User pages"><Button variant="secondary" className="pagination-button" aria-label="Previous page" disabled={currentPage <= 1} onClick={() => setPage(currentPage - 1)}><ArrowLeft size={14} aria-hidden="true" />Previous</Button><span aria-live="polite">Page {currentPage} of {pageCount}</span><Button variant="secondary" className="pagination-button" aria-label="Next page" disabled={currentPage >= pageCount} onClick={() => setPage(currentPage + 1)}>Next<ArrowRight size={14} aria-hidden="true" /></Button></nav>}
    </section>
    {editorOpen && <AdminDialog title={editingId ? "Edit user" : "Create user"} description="System roles and component memberships are managed separately." onClose={closeEditor} footer={<><Button variant="secondary" onClick={closeEditor}>Cancel</Button><Button onClick={saveUser} disabled={pending}>{editingId ? "Save changes" : "Create user"}</Button></>}>
      <AdminField label="Full name"><input value={name} onChange={(event) => setName(event.target.value)} placeholder="Full name" /></AdminField>
      <AdminField label="Institutional email"><input type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@ugrad.iiuc.ac.bd" /></AdminField>
      <AdminField label="System role" hint="Resolver and Senior Resolver are component membership roles, managed in Components."><select value={role} onChange={(event) => setRole(event.target.value as SystemRole)}><option value={SYSTEM_ROLE.USER}>User</option><option value={SYSTEM_ROLE.CCM}>CCM</option><option value={SYSTEM_ROLE.ADMIN}>Admin</option></select></AdminField>
      <div className="admin-field-pair"><AdminField label="Department affiliation"><select value={departmentId} onChange={(event) => { const next = event.target.value; setDepartmentId(next); if (next) setFacultyId(data.components.find((item) => item.id === next)?.parentId ?? ""); }}><option value="">None</option>{academicComponents.filter((item) => item.parentId).map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></AdminField><AdminField label="Faculty affiliation"><select value={facultyId} onChange={(event) => setFacultyId(event.target.value)}><option value="">None</option>{facultyComponents.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}</select></AdminField></div>
      {!editingId && <><label className="admin-check"><input type="checkbox" checked={generatePassword} onChange={(event) => setGeneratePassword(event.target.checked)} /><span>Generate a password</span></label>{!generatePassword && <AdminField label="Initial password" hint="At least 12 characters. This is shown only while creating the account."><input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} /></AdminField>}</>}
      <label className="admin-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} /><span>Account active</span></label>
      {role === SYSTEM_ROLE.ADMIN && <AdminNotice>Admin users cannot hold component memberships.</AdminNotice>}
      {error && <AdminNotice tone="error">{error}</AdminNotice>}
    </AdminDialog>}
  </main>;
}
