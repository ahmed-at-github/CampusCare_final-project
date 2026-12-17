import { useMemo, useState } from "react";
import { ArrowUpRight, Bell, Check, CheckCheck, Clock3, GitMerge, Inbox, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import type { NotificationType } from "@cmp3/shared";
import { Button } from "../components/ui/button";
import { useMarkAllNotificationsRead, useMarkNotificationRead, useNotifications } from "../hooks/notifications";

type NoticeKind = "case" | "identity" | "merge" | "overdue";
const copy: Record<NotificationType, { kind: NoticeKind; title: string; detail: string }> = {
  complaint_submitted: { kind: "case", title: "A complaint was received", detail: "A complaint was submitted and added to the review queue." },
  complaint_status_changed: { kind: "case", title: "A case needs your attention", detail: "A case you can access changed status." },
  complaint_task_updated: { kind: "case", title: "A task was updated", detail: "A task on a case you can access changed." },
  complaint_delegated: { kind: "case", title: "A case task was assigned", detail: "A case task was assigned to a resolver." },
  complaint_task_reassigned: { kind: "case", title: "A case task was reassigned", detail: "A case task was assigned to another resolver." },
  complaint_forwarded: { kind: "case", title: "A case was forwarded", detail: "A case was routed to another component." },
  complaint_escalated: { kind: "case", title: "A case was escalated", detail: "A case was moved to a higher component." },
  complaint_shared: { kind: "case", title: "A case was shared", detail: "A case was shared with additional components." },
  identity_reselection_required: { kind: "identity", title: "Choose an identity resolver", detail: "Your anonymous case was routed. Choose who can see your identity." },
  owner_reassigned: { kind: "case", title: "A case Owner was reassigned", detail: "The Owner of a case you can access changed." },
  complaint_merged_duplicate: { kind: "merge", title: "Your complaint was merged", detail: "This complaint was linked to a surviving complaint." },
  complaint_duplicate_merged: { kind: "merge", title: "A duplicate case was merged", detail: "A duplicate was linked to this complaint." },
  complaint_overdue: { kind: "overdue", title: "A case is overdue", detail: "A case you own has passed its due date." },
  student_account_pending_activation: { kind: "identity", title: "New account awaiting activation", detail: "A student account was created. Review inactive accounts in Users & access to activate it." },
};

function NoticeIcon({ kind }: { kind: NoticeKind }) {
  if (kind === "identity") return <UserRound size={17} />;
  if (kind === "merge") return <GitMerge size={17} />;
  if (kind === "overdue") return <Clock3 size={17} />;
  return <Bell size={17} />;
}

function timeLabel(value: string) {
  const date = new Date(value);
  const delta = Math.max(0, Date.now() - date.getTime());
  if (delta < 60_000) return "Just now";
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} minutes ago`;
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} hours ago`;
  return date.toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function NotificationsPage() {
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const query = useNotifications();
  const markOne = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const items = query.data?.items ?? [];
  const unreadCount = query.data?.unreadCount ?? 0;
  const visibleItems = useMemo(() => filter === "unread" ? items.filter((item) => item.readAt === null) : items, [filter, items]);

  return <main className="page-shell notifications-page">
    <div className="page-heading">
      <div><span className="eyebrow"><i className="eyebrow-dot" />WORKSPACE</span><h1>Notifications</h1><p>Account and case updates that need your attention.</p></div>
    </div>
    <section className="panel notification-panel" aria-labelledby="notification-list-heading">
      <div className="panel-heading notification-panel-heading">
        <div><h2 id="notification-list-heading">Your updates</h2><p>{unreadCount ? `${unreadCount} unread` : "You’re all caught up"}</p></div>
        <Button variant="secondary" className="notification-mark-all" onClick={() => markAll.mutate()} disabled={unreadCount === 0 || markAll.isPending}><CheckCheck size={15} aria-hidden="true" />Mark all as read</Button>
      </div>
      <div className="notification-filter-row">
        <div className="notification-filters" role="group" aria-label="Filter notifications">
          <button type="button" className={filter === "all" ? "notification-filter is-active" : "notification-filter"} aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All <span>{items.length}</span></button>
          <button type="button" className={filter === "unread" ? "notification-filter is-active" : "notification-filter"} aria-pressed={filter === "unread"} onClick={() => setFilter("unread")}>Unread <span>{unreadCount}</span></button>
        </div>
      </div>
      {query.isLoading ? <div className="notification-empty"><strong>Loading notifications…</strong></div> : query.isError ? <div className="notification-empty" role="alert"><strong>Notifications could not be loaded</strong><p>{query.error.message}</p></div> : visibleItems.length ? <ul className="notification-list">
        {visibleItems.map((item) => {
          const notice = copy[item.type];
          const unread = item.readAt === null;
          return <li className={unread ? "notification-row is-unread" : "notification-row"} key={item.id}>
            <span className={`notification-kind-icon notification-kind-${notice.kind}`} aria-hidden="true"><NoticeIcon kind={notice.kind} /></span>
            <div className="notification-copy">
              <div className="notification-title-line"><strong>{notice.title}</strong>{unread && <span className="notification-unread-label"><i />Unread</span>}</div>
              <p>{notice.detail}</p>
              <div className="notification-meta">{item.complaint && <><Link to={`/complaints/${item.complaint.trackingId}`}>{item.complaint.trackingId}<ArrowUpRight size={13} /></Link><span className="notification-status">{item.complaint.status}</span></>}{item.type === "student_account_pending_activation" && <Link to="/admin/users">Open users<ArrowUpRight size={13} /></Link>}<span className="notification-time">{timeLabel(item.createdAt)}</span></div>
            </div>
            {unread && <Button variant="ghost" className="notification-mark-read" aria-label={`Mark ${notice.title} as read`} title="Mark as read" onClick={() => markOne.mutate(item.id)} disabled={markOne.isPending}><Check size={17} /></Button>}
          </li>;
        })}
      </ul> : <div className="notification-empty"><span><Inbox size={20} /></span><strong>{filter === "unread" ? "No unread notifications" : "No notifications yet"}</strong><p>{filter === "unread" ? "New updates will appear here when they need your attention." : "Account and case updates will appear here."}</p></div>}
      {(markAll.isError || markOne.isError) && <p className="notification-error" role="alert">A notification could not be updated. Please try again.</p>}
    </section>
    <p className="notification-privacy-note">Account updates contain no personal details. Case updates show only status and tracking IDs. Opening a destination checks your current access.</p>
  </main>;
}
