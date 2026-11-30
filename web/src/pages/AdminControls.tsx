import { useEffect, useMemo, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import { Check, Search, X } from "lucide-react";
import { Button } from "../components/ui/button";
import { SYSTEM_ROLE } from "@cmp3/shared";
import type { AdminUser } from "./adminData";
import "./admin.css";

export function AdminDialog({ title, description, children, onClose, footer }: { title: string; description?: string; children: ReactNode; onClose: () => void; footer: ReactNode }) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) { if (event.key === "Escape") onClose(); }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return <div className="admin-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="admin-dialog" role="dialog" aria-modal="true" aria-label={title}>
      <div className="admin-dialog-heading"><div><h2>{title}</h2>{description && <p>{description}</p>}</div><Button variant="secondary" className="admin-icon-action" onClick={onClose} aria-label="Close dialog"><X size={16} /></Button></div>
      <div className="admin-dialog-body">{children}</div><div className="admin-dialog-footer">{footer}</div>
    </section>
  </div>;
}

export function AdminNotice({ tone = "info", children }: { tone?: "info" | "error" | "success"; children: ReactNode }) {
  return <div className={`admin-notice admin-notice-${tone}`} role={tone === "error" ? "alert" : "status"}>{children}</div>;
}

export function AdminField({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="admin-field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function AdminUserPicker({ users, value, onChange }: { users: AdminUser[]; value: string; onChange: (id: string) => void }) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const selected = users.find((user) => user.id === value);
  const matches = useMemo(() => users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(query.trim().toLowerCase())), [users, query]);
  function moveActive(direction: 1 | -1) {
    if (!matches.length) return -1;
    for (let step = 1; step <= matches.length; step += 1) {
      const index = (activeIndex + direction * step + matches.length) % matches.length;
      const user = matches[index]!;
      if (user.active && user.role !== SYSTEM_ROLE.ADMIN) return index;
    }
    return activeIndex;
  }
  function handleKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") { setExpanded(false); return; }
    if (event.key === "ArrowDown") { event.preventDefault(); setActiveIndex(moveActive(1)); setExpanded(true); }
    if (event.key === "ArrowUp") { event.preventDefault(); setActiveIndex(moveActive(-1)); }
    if (event.key === "Enter" && expanded) {
      event.preventDefault();
      const option = matches[activeIndex];
      if (option?.active && option.role !== SYSTEM_ROLE.ADMIN) { onChange(option.id); setExpanded(false); setQuery(""); }
    }
  }

  return <div className="admin-user-picker">
    {selected && !expanded ? <div className="admin-user-selected"><span className="admin-user-selected-icon"><Check size={15} /></span><span className="admin-user-selected-copy"><strong>{selected.name}</strong><small>{selected.email}</small></span><Button variant="secondary" onClick={() => { setQuery(""); setExpanded(true); }}>Change</Button></div> : <>
      <label className="admin-user-search"><Search size={16} aria-hidden="true" /><input role="combobox" aria-label="Search users" aria-autocomplete="list" aria-expanded={expanded} aria-controls="admin-user-options" value={query} placeholder="Search by name or email" onFocus={() => setExpanded(true)} onChange={(event) => { setQuery(event.target.value); const nextMatches = users.filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(event.target.value.trim().toLowerCase())); const firstEligible = nextMatches.findIndex((user) => user.active && user.role !== SYSTEM_ROLE.ADMIN); setActiveIndex(firstEligible < 0 ? 0 : firstEligible); setExpanded(true); }} onKeyDown={handleKeyDown} /><button type="button" aria-label="Close user search" onClick={() => { setExpanded(false); setQuery(""); }}><X size={15} /></button></label>
      {expanded && <div className="admin-user-options" id="admin-user-options" role="listbox" aria-label="Matching users">{matches.length ? matches.map((user, index) => {
        const eligible = user.active && user.role !== SYSTEM_ROLE.ADMIN;
        return <button type="button" role="option" aria-selected={user.id === value} key={user.id} className={`${user.id === value ? "is-selected" : ""} ${index === activeIndex ? "is-active" : ""}`} disabled={!eligible} onMouseDown={(event) => event.preventDefault()} onClick={() => { onChange(user.id); setExpanded(false); setQuery(""); }}><span><strong>{user.name}</strong><small>{user.email}</small></span><small>{user.role === SYSTEM_ROLE.ADMIN ? "Admin · unavailable" : !user.active ? "Inactive · unavailable" : user.id === value ? "Selected" : "Available"}</small></button>;
      }) : <p className="admin-user-no-results">No users match “{query}”.</p>}</div>}
      <small className="admin-user-picker-hint">Search by name or email. Admin and inactive accounts cannot be members.</small>
    </>}
  </div>;
}
