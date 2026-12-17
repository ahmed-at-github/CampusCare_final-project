import { Bell, BookOpen, ChartNoAxesColumn, ChevronDown, ClipboardList, FilePlus2, FolderKanban, Globe, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Settings, ShieldCheck, X } from "lucide-react";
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
  { label: "Admin: Users", path: "/admin/users", icon: ShieldCheck, roles: [MOCK_USER_ROLE.ADMIN] },
  { label: "Admin: Components", path: "/admin/components", icon: Settings, roles: [MOCK_USER_ROLE.ADMIN] },
  { label: "Admin: Public text", path: "/admin/public-dashboard", icon: Globe, roles: [MOCK_USER_ROLE.ADMIN] },
  { label: "My Complaints", path: "/complaints", icon: FolderKanban, roles: [MOCK_USER_ROLE.STUDENT] },
  { label: "Assigned to Me", path: "/complaints", icon: ClipboardList, roles: [MOCK_USER_ROLE.ASSIGNED_RESOLVER] },
  { label: "Owned by Me", path: "/complaints", icon: BookOpen, roles: [MOCK_USER_ROLE.OWNER] },
  { label: "Submit Complaint", path: "/submit", icon: FilePlus2, roles: [MOCK_USER_ROLE.STUDENT] },
  { label: "CCM Queue", path: "/ccm/queue", icon: ClipboardList, roles: [MOCK_USER_ROLE.CCM] },
  { label: "Public Dashboard", path: "/public", icon: Globe },
  { label: "Analytics", path: "/analytics", icon: ChartNoAxesColumn, roles: [MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN] },
  { label: "Notifications", path: "/notifications", icon: Bell },
];

export function AppFrame({ role, userName, userEmail, onLogout }: Props) {
  const [logoutPending, setLogoutPending] = useState(false);
  const [logoutError, setLogoutError] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const { data: unreadNotificationData } = useUnreadNotificationCount();
  const unreadNotificationCount = unreadNotificationData?.unreadCount ?? 0;
  const location = useLocation();
  const visibleItems = items.filter((item) => !item.roles || item.roles.includes(role));

  function navigationLinks(mobile: boolean) {
    return visibleItems.map(({ label, path, icon: Icon }) => {
      const active = location.pathname === path || (path === "/complaints" && location.pathname.startsWith(path));
      return <Link key={`${label}-${path}`} to={path} onClick={mobile ? (event) => event.currentTarget.closest("details")?.removeAttribute("open") : undefined} aria-label={!mobile && sidebarCollapsed ? `${label}${path === "/notifications" && unreadNotificationCount > 0 ? `, ${unreadNotificationCount} unread` : ""}` : undefined} title={!mobile && sidebarCollapsed ? label : undefined} aria-current={active ? "page" : undefined} className={`nav-link ${active ? "nav-link-active" : "nav-link-idle"}`}><Icon size={16} strokeWidth={1.8} /><span className="nav-link-label">{label}</span>{path === "/notifications" && unreadNotificationCount > 0 && <span className="nav-unread-count" aria-label={`${unreadNotificationCount} unread notifications`}>{unreadNotificationCount}</span>}</Link>;
    });
  }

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

  return <div className={`app-layout${sidebarCollapsed ? " app-layout-sidebar-collapsed" : ""}`}>
    <aside className="sidebar">
      <Link to="/dashboard" className="brand" aria-label="CampusCare dashboard"><span className="brand-mark">C</span><span><b>CampusCare</b><small>Complaint management</small></span></Link>
      <div className="sidebar-workspace-heading"><span className="sidebar-label">WORKSPACE</span><button type="button" className="sidebar-collapse-toggle" onClick={() => setSidebarCollapsed((value) => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!sidebarCollapsed} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>{sidebarCollapsed ? <PanelLeftOpen size={18} aria-hidden="true" /> : <PanelLeftClose size={18} aria-hidden="true" />}</button></div>
      <nav className="desktop-workspace-nav" aria-label="Main navigation">{navigationLinks(false)}</nav>
      <details className="mobile-workspace-menu" key={location.pathname} onToggle={(event) => setMobileMenuOpen(event.currentTarget.open)}>
        <summary className={unreadNotificationCount > 0 ? "has-unread" : undefined} aria-label={`Navigation menu${unreadNotificationCount > 0 ? `, ${unreadNotificationCount} unread notifications` : ""}`}><Menu className="mobile-menu-open-icon" size={20} aria-hidden="true" /><X className="mobile-menu-close-icon" size={20} aria-hidden="true" />{unreadNotificationCount > 0 && <span className="mobile-menu-unread-count" aria-hidden="true">{unreadNotificationCount}</span>}</summary>
        <div className="mobile-menu-panel">
          <nav aria-label="Mobile navigation">{navigationLinks(true)}</nav>
          <div className="mobile-menu-account"><span className="avatar-mark">{userName.slice(0, 1)}</span><span><b>{userName}</b><small>{role}</small></span></div>
          <div className="mobile-menu-actions">{mobileMenuOpen && <BetaFeedback key={location.pathname} userEmail={userEmail} />}<Button variant="secondary" className="logout-button" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void handleLogout(); }} disabled={logoutPending}><LogOut size={16} />{logoutPending ? "Signing out…" : "Sign out"}</Button></div>
        </div>
      </details>
    </aside>
    <section className="app-main"><header className="app-header"><div><span className="header-kicker">CAMPUSCARE / WORKSPACE</span><b>{userName}</b></div><div className="header-actions"><BetaFeedback key={`feedback-${location.pathname}`} userEmail={userEmail} /><details className="header-profile-menu" key={`profile-${location.pathname}`} onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}><summary className="header-user" aria-label={`Account menu for ${userName}`}><span className="avatar-mark">{userName.slice(0, 1)}</span><span><b>{userName}</b><small>{role}</small></span><ChevronDown size={16} aria-hidden="true" /></summary><div className="header-profile-panel"><Button variant="secondary" className="logout-button" onClick={(event) => { event.currentTarget.closest("details")?.removeAttribute("open"); void handleLogout(); }} disabled={logoutPending}><LogOut size={16} />{logoutPending ? "Signing out…" : "Sign out"}</Button></div></details></div></header>{logoutError && <div className="logout-error" role="alert">Unable to sign out. Please try again.</div>}<Outlet /></section>
  </div>;
}
