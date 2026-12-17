import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Globe, ShieldAlert } from "lucide-react";
import { publicDashboardSettingSchema, publicDescriptionExcerpt, type PublicDashboardSetting } from "@cmp3/shared";
import { getPublicDashboardSetting, savePublicDashboardSetting } from "../api/admin";
import { Button } from "../components/ui/button";
import { publicComplaintKeys } from "../hooks/public";
import "./publicDashboardSettings.css";

const settingKey = ["admin", "public-dashboard-setting"] as const;
const sampleDescription = "The laboratory computers have been unavailable during several scheduled classes. Students need working equipment to complete practical assignments on time. Please repair the computers and share an expected date for restoring access.";
type Choice = "25" | "33" | "50" | "custom";

function SettingForm({ saved }: { saved: PublicDashboardSetting }) {
  const queryClient = useQueryClient();
  const [choice, setChoice] = useState<Choice>([25, 33, 50].includes(saved.percentage) ? String(saved.percentage) as Choice : "custom");
  const [custom, setCustom] = useState(String(saved.percentage));
  const [savedMessage, setSavedMessage] = useState("");
  const percentage = choice === "custom" ? Number(custom) : Number(choice);
  const valid = publicDashboardSettingSchema.safeParse({ percentage }).success;
  const changed = valid && percentage !== saved.percentage;
  const mutation = useMutation({
    mutationFn: savePublicDashboardSetting,
    onSuccess: async (setting) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: settingKey }),
        queryClient.invalidateQueries({ queryKey: publicComplaintKeys.all }),
      ]);
      setSavedMessage(`${setting.percentage}% now applies to all opted-in complaints.`);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    if (!valid || !changed || mutation.isPending) return;
    setSavedMessage("");
    mutation.mutate({ percentage });
  }

  return <main className="page-shell admin-page public-settings-page">
    <div className="page-heading admin-page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />ADMIN SETTINGS</span><h1>Public dashboard text</h1><p>Choose how much of each opted-in complaint description appears to signed-in users.</p></div></div>
    <form className="panel public-settings-panel" onSubmit={submit}>
      <div className="admin-section-head"><div><h2>Description length</h2><p>One percentage applies immediately to existing and new public complaints.</p></div><span className="admin-count">Currently {saved.percentage}%</span></div>
      <fieldset className="public-settings-options"><legend>Show this percentage of the submitted description</legend>
        {(["25", "33", "50", "custom"] as const).map((option) => <label key={option} className={choice === option ? "public-settings-option is-selected" : "public-settings-option"}><input type="radio" name="description-percentage" value={option} checked={choice === option} onChange={() => { setChoice(option); setSavedMessage(""); }} /><span>{option === "custom" ? "Custom" : `${option}%`}</span></label>)}
      </fieldset>
      {choice === "custom" && <label className="public-settings-custom"><span>Custom percentage</span><div><input type="number" min="1" max="100" step="1" value={custom} onChange={(event) => { setCustom(event.currentTarget.value); setSavedMessage(""); }} aria-describedby="public-settings-custom-help" /><span>%</span></div><small id="public-settings-custom-help">Enter a whole number from 1 to 100.</small></label>}
      {!valid && choice === "custom" && <p className="public-settings-error" role="alert">Enter a whole percentage from 1 to 100.</p>}
      <div className="public-settings-preview" aria-label="Fictional description preview"><div><Globe size={17} aria-hidden="true" /><strong>Example public card</strong><span>{valid ? `${percentage}% shown` : "Choose a valid percentage"}</span></div><p>{valid ? publicDescriptionExcerpt(sampleDescription, percentage) : sampleDescription}</p></div>
      <div className="admin-notice public-settings-warning"><ShieldAlert size={18} aria-hidden="true" /><span>{percentage === 100 && valid ? "At 100%, the full submitted description appears to every signed-in user. " : "The submitted description may contain details that identify someone. "}Saving changes all opted-in public complaints immediately, including older complaints.</span></div>
      {mutation.isError && <p className="public-settings-error" role="alert">Couldn’t save the setting. {mutation.error.message}</p>}
      {savedMessage && <p className="admin-notice admin-notice-success" role="status">{savedMessage}</p>}
      <div className="public-settings-actions"><Button type="submit" disabled={!changed || mutation.isPending}>{mutation.isPending ? "Saving…" : "Save percentage"}</Button></div>
    </form>
  </main>;
}

export function PublicDashboardSettingsPage() {
  const query = useQuery({ queryKey: settingKey, queryFn: ({ signal }) => getPublicDashboardSetting(signal) });
  if (query.isPending) return <main className="page-shell admin-page" role="status">Loading public dashboard settings…</main>;
  if (query.isError) return <main className="page-shell admin-page"><div className="panel"><p role="alert">Couldn’t load public dashboard settings. {query.error.message}</p><Button variant="secondary" onClick={() => void query.refetch()}>Try again</Button></div></main>;
  return <SettingForm saved={query.data} />;
}
