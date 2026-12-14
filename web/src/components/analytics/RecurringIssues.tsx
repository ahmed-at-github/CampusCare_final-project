import { useId, useState, type ReactElement } from "react";
import { GitMerge, UsersRound } from "lucide-react";
import type { RecurringIndicator } from "./analytics-types";
import { formatCount } from "./format";

export function RecurringIssues({ indicators }: { indicators: RecurringIndicator[] }): ReactElement {
  const [grouping, setGrouping] = useState("component");
  const groupName = useId();
  const groups = new Map<string, { label: string; mergedCount: number; cosignerCount: number }>();
  for (const indicator of indicators) {
    const key = grouping === "component" ? indicator.componentKey : indicator.category;
    const label = grouping === "component" ? indicator.componentName : indicator.category;
    const previous = groups.get(key);
    groups.set(key, { label, mergedCount: (previous?.mergedCount ?? 0) + indicator.mergedCount, cosignerCount: (previous?.cosignerCount ?? 0) + indicator.cosignerCount });
  }
  const rows = [...groups.entries()].sort((a, b) => b[1].mergedCount - a[1].mergedCount || b[1].cosignerCount - a[1].cosignerCount || a[1].label.localeCompare(b[1].label));
  return <section className="panel analytics-recurring" aria-labelledby="analytics-recurring-title">
    <div className="analytics-section-heading"><div><h2 id="analytics-recurring-title">Recurring-issue indicators</h2><p>Where duplicate reports and co-signers accumulate</p></div><span className="analytics-period">All time</span></div>
    <fieldset className="analytics-grouping"><legend>Group recurring-issue indicators</legend>{["component", "category"].map((value) => <label key={value}><input type="radio" name={groupName} value={value} checked={grouping === value} onChange={(): void => setGrouping(value)} /><span>By {value}</span></label>)}</fieldset>
    <p className="analytics-proxy-note">These counts indicate repeated reports, rather than distinct issue types. A merge can also add a co-signer, so the two counts are shown separately.</p>
    {rows.length ? <div className="analytics-table-container"><table className="analytics-table analytics-responsive-table"><caption>Recurring-issue indicators by {grouping}</caption><thead><tr><th scope="col">{grouping === "component" ? "Component" : "Category"}</th><th scope="col"><span className="analytics-column-label"><GitMerge size={14} aria-hidden="true" />Merged duplicates</span></th><th scope="col"><span className="analytics-column-label"><UsersRound size={14} aria-hidden="true" />Co-signers</span></th></tr></thead><tbody>{rows.map(([key, row]) => <tr key={key}><th scope="row">{row.label}</th><td data-label="Merged duplicates">{formatCount(row.mergedCount)}</td><td data-label="Co-signers">{formatCount(row.cosignerCount)}</td></tr>)}</tbody></table></div>
      : <div className="analytics-inline-empty"><strong>No repeated reports recorded</strong><p>Merged duplicates and co-signers will appear here as they are added.</p></div>}
    <p className="analytics-footnote">Attributed to each surviving case’s current component and submitted category. Ordered by merged duplicates, then co-signers.</p>
  </section>;
}
