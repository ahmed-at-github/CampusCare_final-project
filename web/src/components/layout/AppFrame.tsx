import { Bell, BookOpen, ChartNoAxesColumn, ClipboardList, FilePlus2, FolderKanban, LayoutDashboard, LogOut, Settings, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { useLocation, Link, Outlet } from "react-router-dom";
import { MOCK_USER_ROLE, type MockUserRole } from "@cmp3/shared";
import { Button } from "../ui/button";
import { BetaFeedback } from "../shared/BetaFeedback";
import { useUnreadNotificationCount } from "../../hooks/notifications";

type Props = { role: MockUserRole; userName: string; userEmail: string; onLogout: () => Promise<void> };
type Item = { label: string; path: string; icon: LucideIcon; roles?: MockUserRole[] };
const items: Item[] = [
  { label: "Dashboard", path: "/dashboard", icon: LayoutDashboard },
  { label: "My Complaints", path: "/complaints", icon: FolderKanban, roles: [MOCK_USER_ROLE.STUDENT] },
  { label: "Assigned to Me", path: "/complaints", icon: ClipboardList, roles: [MOCK_USER_ROLE.ASSIGNED_RESOLVER] },
  { label: "Owned by Me", path: "/complaints", icon: BookOpen, roles: [MOCK_USER_ROLE.OWNER] },
  { label: "Submit Complaint", path: "/submit", icon: FilePlus2, roles: [MOCK_USER_ROLE.STUDENT] },
  { label: "CCM Queue", path: "/ccm/queue", icon: ClipboardList, roles: [MOCK_USER_ROLE.CCM] },
  { label: "Public Dashboard", path: "/public", icon: ChartNoAxesColumn },
  { label: "Analytics", path: "/analytics", icon: ChartNoAxesColumn, roles: [MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN] },
  { label: "Admin: Components", path: "/admin/components", icon: Settings, roles: [MOCK_USER_ROLE.ADMIN] },
  { label: "Admin: Users", path: "/admin/users", icon: ShieldCheck, roles: [MOCK_USER_ROLE.ADMIN] },
  { label: "Notifications", path: "/notifications", icon: Bell },
];

export function AppFrame({ role, userName, userEmail, onLogout }: Props) {
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const { data: unreadNotificationData } = useUnreadNotificationCount();
  const unreadNotificationCount = unreadNotificationData?.unreadCount ?? 0;
  const location = useLocation();
  const visibleItems = items.filter((item) => !item.roles || item.roles.includes(role));

  async function handleLogout() {
    setLogoutPending(true);
    setLogoutError(false);
    try {
      await onLogout();
    } catch {
      setLogoutError(true);
      setLogoutPending(false);
    }
  }

  return <div className="app-layout">
    <aside className="sidebar">
      <Link to="/dashboard" className="brand"><span className="brand-mark">C</span><span><b>CampusCare</b><small>Complaint management</small></span></Link>
      <div className="sidebar-label">WORKSPACE</div>
      <nav aria-label="Main navigation">{visibleItems.map(({ label, path, icon: Icon }) => {
        const active = location.pathname === path || (path === "/complaints" && location.pathname.startsWith(path));
        return <Link key={`${label}-${path}`} to={path} aria-current={active ? "page" : undefined} className={`nav-link ${active ? "nav-link-active" : "nav-link-idle"}`}><Icon size={16} strokeWidth={1.8} /><span>{label}</span>{path === "/notifications" && unreadNotificationCount > 0 && <span className="nav-unread-count" aria-label={`${unreadNotificationCount} unread notifications`}>{unreadNotificationCount}</span>}</Link>;
      })}</nav>
      <p className="mobile-nav-hint">Scroll navigation for more pages</p>
    </aside>
    <section className="app-main"><header className="app-header"><div><span className="header-kicker">CAMPUSCARE / WORKSPACE</span><b>{userName}</b></div><div className="header-actions"><BetaFeedback key={location.pathname} userEmail={userEmail} /><div className="header-user"><span className="avatar-mark">{userName.slice(0, 1)}</span><span><b>{userName}</b><small>{role}</small></span></div><Button variant="secondary" className="logout-button" onClick={handleLogout} disabled={logoutPending}><LogOut size={14} />{logoutPending ? "Signing out…" : "Sign out"}</Button></div></header>{logoutError && <div className="logout-error" role="alert">Unable to sign out. Please try again.</div>}<Outlet /></section>
  </div>;
}
