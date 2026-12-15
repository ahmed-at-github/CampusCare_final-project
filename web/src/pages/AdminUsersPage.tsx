import { useMemo, useState } from "react";
import { Plus, Search, Users } from "lucide-react";
import { Button } from "../components/ui/button";
import { SYSTEM_ROLE } from "@cmp3/shared";
import { AdminDialog, AdminField, AdminNotice } from "./AdminControls";
import { systemRoleLabel, useAdminData, type AdminUser, type SystemRole } from "./adminData";

export function AdminUsersPage() {
  const { data, run, pending } = useAdminData();
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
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

  const visibleUsers = useMemo(() => data.users.filter((user) => {
    const matchesQuery = `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesQuery && (roleFilter === "all" || user.role === roleFilter);
  }), [data.users, query, roleFilter]);
  const academicComponents = data.components.filter((item) => data.layers.find((layer) => layer.id === item.layerId)?.name === "Academic");
  const facultyComponents = academicComponents.filter((item) => !item.parentId && item.name.startsWith("Faculty"));
  const memberCount = (id: string) => data.members.filter((item) => item.userId === id).length;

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

  return <main className="page-shell admin-page"><div className="page-heading admin-page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />ADMINISTRATION</span><h1>Users & access</h1><p>Manage accounts, system roles, and student affiliations.</p></div><Button onClick={() => openEditor()}><Plus size={16} /> Create user</Button></div>
    <AdminNotice>Admin accounts are separate from case handling. A component member cannot become Admin until their memberships are removed.</AdminNotice>
    {feedback && <AdminNotice tone={feedback.startsWith("Error:") ? "error" : "success"}>{feedback}</AdminNotice>}{createdPassword && <AdminNotice tone="success"><strong>Generated initial password</strong><div className="admin-generated-password">{createdPassword}</div><span>Copy it now and pass it to the user securely. It will disappear when you leave this page.</span><Button variant="secondary" onClick={() => setCreatedPassword("")}>Dismiss</Button></AdminNotice>}
    <section className="panel admin-users-panel"><div className="admin-section-head"><div><h2>User directory</h2><p>{data.users.length} accounts · {data.users.filter((item) => item.active).length} active</p></div><span className="admin-preview-pill">Live accounts</span></div>
      <div className="admin-user-filters"><label className="admin-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search name or email" aria-label="Search users by name or email" /></label><label className="admin-filter-label">System role<select value={roleFilter} onChange={(event) => setRoleFilter(event.target.value)}><option value="all">All roles</option><option value={SYSTEM_ROLE.USER}>User</option><option value={SYSTEM_ROLE.CCM}>CCM</option><option value={SYSTEM_ROLE.ADMIN}>Admin</option></select></label></div>
      <div className="admin-user-table-wrap"><table className="admin-user-table"><thead><tr><th>User</th><th>System role</th><th>Affiliation</th><th>Memberships</th><th>Status</th><th>Actions</th></tr></thead><tbody>{visibleUsers.map((user) => <tr key={user.id}><td data-label="User"><div className="admin-table-person"><span className="admin-avatar">{user.name.slice(0, 1)}</span><span><strong>{user.name}</strong><small>{user.email}</small></span></div></td><td data-label="System role"><span className={`admin-role-badge admin-role-${user.role.toLowerCase()}`}>{systemRoleLabel[user.role]}</span></td><td data-label="Affiliation">{user.departmentId ? <span>{data.components.find((item) => item.id === user.departmentId)?.name}<small>{data.components.find((item) => item.id === user.facultyId)?.name}</small></span> : <span className="admin-muted">—</span>}</td><td data-label="Memberships">{memberCount(user.id) ? `${memberCount(user.id)} component${memberCount(user.id) === 1 ? "" : "s"}` : <span className="admin-muted">—</span>}</td><td data-label="Status"><span className={`admin-state-badge ${user.active ? "is-active" : ""}`}>{user.active ? "Active" : "Inactive"}</span></td><td data-label="Actions"><div className="admin-table-actions"><Button variant="secondary" onClick={() => openEditor(user)}>Edit</Button><Button variant="secondary" onClick={() => void toggleActive(user)} disabled={pending}>{user.active ? "Deactivate" : "Activate"}</Button></div></td></tr>)}</tbody></table>{!visibleUsers.length && <div className="admin-empty"><Users size={22} /><strong>No users found</strong><span>Try another name, email, or role.</span></div>}</div>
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
