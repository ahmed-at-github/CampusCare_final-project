import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import {
  ArrowRight,
  Building2,
  CircleHelp,
  FileText,
  GraduationCap,
  LockKeyhole,
  Paperclip,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  PRESET_PRIORITIES,
  type PresetPriority,
  type ComplaintCategory,
  type SelectableComponent,
} from "@cmp3/shared";
import {
  getComponentResolvers,
  getSelectableComponents,
  submitComplaint,
  uploadAttachment,
} from "../api/complaints";
import { Button } from "../components/ui/button";
import { useToast } from "../components/shared/ToastProvider";
import { RoutingSuggestionPanel } from "../components/shared/RoutingSuggestionPanel";
import { WritingAssistantPanel } from "../components/submit/WritingAssistantPanel";

type Category = ComplaintCategory;
type AcademicSubcategory = "Core Academic" | "Disciplinary Body";
// Presentation grouping only; component IDs remain the routing authority.
function academicComponents(
  components: SelectableComponent[],
  subcategory: AcademicSubcategory,
) {
  return components.filter(
    (component) =>
      (component.name.trim().toLowerCase() === "proctorial body") ===
      (subcategory === "Disciplinary Body"),
  );
}
type PriorityHint = PresetPriority;
type MockFile = { id: string; file: File; attachmentId?: string };
const allowedTypes = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const maxFileSize = 10 * 1024 * 1024;
const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

export function SubmitComplaintPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [category, setCategory] = useState<Category>("Academic");
  const [academicSubcategory, setAcademicSubcategory] =
    useState<AcademicSubcategory>("Core Academic");
  const [departmentComponentId, setDepartmentComponentId] = useState<
    string | null
  >(null);
  const [componentId, setComponentId] = useState("");
  const [components, setComponents] = useState<SelectableComponent[]>([]);
  const [componentsLoading, setComponentsLoading] = useState(true);
  const [resolvers, setResolvers] = useState<
    Array<{ id: string; name: string; title: string }>
  >([]);
  const [resolversLoading, setResolversLoading] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<PriorityHint | "">("");
  const [files, setFiles] = useState<MockFile[]>([]);
  const [fileError, setFileError] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [resolver, setResolver] = useState("");
  const [publicOptIn, setPublicOptIn] = useState(false);
  const [alreadyRaised, setAlreadyRaised] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationAttempted, setValidationAttempted] = useState(false);
  const [mobileLayout, setMobileLayout] = useState(() =>
    window.matchMedia("(max-width: 760px)").matches,
  );
  const fileInput = useRef<HTMLInputElement>(null);
  const assistantDialog = useRef<HTMLDialogElement>(null);
  const assistantTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 760px)");
    const updateLayout = () => setMobileLayout(media.matches);
    media.addEventListener("change", updateLayout);
    return () => media.removeEventListener("change", updateLayout);
  }, []);
  const anonymousValid =
    !anonymous ||
    (acknowledged && (category === "Not sure" || Boolean(resolver)));
  const descriptionError =
    description.trim().length === 0
      ? "Enter the details of your complaint."
      : description.trim().length < 150
        ? `Add at least ${150 - description.trim().length} more characters (150 minimum).`
        : description.trim().length > 20_000
          ? "Keep your complaint under 20,000 characters."
          : "";
  const visibleComponents =
    category === "Academic"
      ? academicComponents(components, academicSubcategory)
      : components;
  const componentLabel =
    category === "Academic"
      ? academicSubcategory === "Disciplinary Body"
        ? "disciplinary body"
        : "department or academic body"
      : "office";
  const componentHelp =
    category === "Academic"
      ? academicSubcategory === "Disciplinary Body"
        ? "Select the Proctorial Body for disciplinary concerns."
        : "Your department is selected by default when available. You can choose another relevant academic body."
      : "Select the administration office most relevant to your concern.";
  const unavailableMessage =
    category === "Academic" && academicSubcategory === "Disciplinary Body"
      ? "The Proctorial Body is currently unavailable. You can choose Not sure for CCM routing."
      : "No components are available. You can choose Not sure for CCM routing.";
  const componentError =
    category !== "Not sure" &&
    !componentsLoading &&
    !visibleComponents.some((item) => item.id === componentId)
      ? visibleComponents.length
        ? `Choose a ${componentLabel}.`
        : unavailableMessage
      : "";
  const acknowledgementError =
    anonymous && !acknowledged
      ? "Confirm that you understand how your identity will be shared."
      : "";
  const resolverError =
    anonymous && category !== "Not sure" && !resolversLoading && !resolver
      ? "Choose one resolver who can see your identity."
      : "";
  const valid =
    !descriptionError &&
    !componentError &&
    anonymousValid &&
    !componentsLoading &&
    !resolversLoading;

  useEffect(() => {
    if (category === "Not sure") {
      setComponents([]);
      setComponentId("");
      setComponentsLoading(false);
      return;
    }
    let active = true;
    setComponentsLoading(true);
    setLoadError("");
    getSelectableComponents(category)
      .then((result) => {
        if (!active) return;
        setComponents(result.components);
        setDepartmentComponentId(result.departmentComponentId);
        const choices =
          category === "Academic"
            ? academicComponents(result.components, "Core Academic")
            : result.components;
        setComponentId((current) =>
          choices.some((item) => item.id === current)
            ? current
            : (choices.find((item) => item.id === result.departmentComponentId)
                ?.id ??
              choices[0]?.id ??
              ""),
        );
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Couldn’t load the available components.",
          );
      })
      .finally(() => {
        if (active) setComponentsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [category]);

  useEffect(() => {
    if (!anonymous || category === "Not sure" || !componentId) {
      setResolvers([]);
      setResolversLoading(false);
      return;
    }
    let active = true;
    setResolversLoading(true);
    setLoadError("");
    getComponentResolvers(componentId)
      .then((result) => {
        if (active) setResolvers(result.resolvers);
      })
      .catch((error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : "Couldn’t load resolvers for this component.",
          );
      })
      .finally(() => {
        if (active) setResolversLoading(false);
      });
    return () => {
      active = false;
    };
  }, [anonymous, category, componentId]);

  function changeCategory(value: Category) {
    if (value === category) return;
    setCategory(value);
    setAcademicSubcategory("Core Academic");
    setComponents([]);
    setComponentId("");
    setResolvers([]);
    setResolver("");
    setAcknowledged(false);
  }

  function changeAcademicSubcategory(value: AcademicSubcategory) {
    const choices = academicComponents(components, value);
    setAcademicSubcategory(value);
    setComponentId(
      choices.find((item) => item.id === departmentComponentId)?.id ??
        choices[0]?.id ??
        "",
    );
    setResolvers([]);
    setResolver("");
    setAcknowledged(false);
  }

  function changeComponent(value: string) {
    setComponentId(value);
    setResolver("");
  }

  function processFiles(selected: File[]) {
    if (!selected.length) return;
    const mimeByExtension = (name: string) => {
      const extension = name.toLowerCase().split(".").at(-1);
      if (extension === "pdf") return "application/pdf";
      if (extension === "png") return "image/png";
      if (extension === "jpg" || extension === "jpeg") return "image/jpeg";
      if (extension === "docx")
        return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
      return "";
    };
    const invalidType = selected.find((file) => {
      const inferredType = mimeByExtension(file.name);
      return (
        !allowedTypes.includes(inferredType) ||
        (file.type && file.type !== inferredType)
      );
    });
    if (invalidType) {
      setFileError(
        `${invalidType.name} isn’t a supported file. Add a PDF, PNG, JPG, or DOCX.`,
      );
      return;
    }
    const emptyFile = selected.find((file) => file.size === 0);
    if (emptyFile) {
      setFileError(`${emptyFile.name} is empty. Choose a file with content.`);
      return;
    }
    const tooLarge = selected.find((file) => file.size > maxFileSize);
    if (tooLarge) {
      setFileError(`${tooLarge.name} is larger than the 10 MB limit.`);
      return;
    }
    if (files.length + selected.length > 5) {
      setFileError(
        "You can attach up to 5 files. Remove a file before adding more.",
      );
      return;
    }
    setFileError("");
    setFiles((current) => [
      ...current,
      ...selected.map((file) => ({
        id: `${file.name}-${file.lastModified}-${Math.random()}`,
        file,
      })),
    ]);
  }

  function addFiles(event: ChangeEvent<HTMLInputElement>) {
    processFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function removeFile(id: string) {
    setFiles((current) => current.filter((item) => item.id !== id));
    setFileError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationAttempted(true);
    if (!valid || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError("");
    try {
      const attachmentIds: string[] = [];
      for (const entry of files) {
        const attachmentId =
          entry.attachmentId ?? (await uploadAttachment(entry.file));
        attachmentIds.push(attachmentId);
        if (!entry.attachmentId)
          setFiles((current) =>
            current.map((item) =>
              item.id === entry.id ? { ...item, attachmentId } : item,
            ),
          );
      }
      const complaint = await submitComplaint({
        category,
        componentId: category === "Not sure" ? null : componentId,
        description,
        priorityHint: priority || null,
        isAnonymous: anonymous,
        identityResolverId:
          anonymous && category !== "Not sure" ? resolver : null,
        anonymityAcknowledged: anonymous && acknowledged,
        publicOptIn,
        flaggedAlreadyRaised: alreadyRaised,
        attachmentIds,
      });
      showToast({
        kind: "success",
        message: `Complaint submitted successfully. Tracking ID: ${complaint.trackingId}`,
      });
      navigate(`/complaints/${complaint.trackingId}`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Your complaint could not be submitted. Please try again.";
      setSubmitError(message);
      showToast({ kind: "error", message });
    } finally {
      setIsSubmitting(false);
    }
  }

  const writingAssistant = (
    <WritingAssistantPanel body={description} onApply={setDescription} />
  );
  const privacyPanel = (
    <section className="submit-card privacy-card">
      <div className="privacy-card-title">
        <LockKeyhole size={15} />
        <h2>Your privacy matters</h2>
      </div>
      <p>
        Only the people responsible for reviewing your case can access its
        details. You can follow progress anytime from your dashboard.
      </p>
      <Link to="/public">
        Learn how privacy works <ArrowRight size={13} />
      </Link>
    </section>
  );

  return (
    <main className="page-shell submit-page">
      <div className="page-heading submit-heading">
        <div>
          <span className="eyebrow">
            <i className="eyebrow-dot" />
            STUDENT SERVICES
          </span>
          <h1>Submit a complaint</h1>
          <p>Share what happened and we’ll help get it to the right team.</p>
        </div>
        <span className="secure-note">
          <LockKeyhole size={14} /> Your report is private
        </span>
      </div>
      {(loadError || submitError) && (
        <div className="file-error" role="alert">
          {submitError || loadError}
        </div>
      )}
      <form className="submit-layout" onSubmit={submit}>
        <div className="submit-main-column">
          <section className="submit-card">
            <div className="submit-section-heading">
              <span className="submit-step">1</span>
              <div>
                <h2>Where should this go?</h2>
                <p>Choose the category that best describes your concern.</p>
              </div>
            </div>
            <div
              className="category-options"
              role="radiogroup"
              aria-label="Complaint category"
            >
              {(["Academic", "Administration", "Not sure"] as Category[]).map(
                (item) => (
                  <button
                    type="button"
                    role="radio"
                    aria-checked={category === item}
                    aria-label={item}
                    title={item}
                    className={`category-option ${category === item ? "is-selected" : ""}`}
                    key={item}
                    onClick={() => changeCategory(item)}
                  >
                    <span className="category-option-icon" aria-hidden="true">
                      {item === "Academic" ? <GraduationCap size={19} /> : item === "Administration" ? <Building2 size={19} /> : <CircleHelp size={19} />}
                    </span>
                    <span className="category-option-copy">
                      <b>{item}</b>
                      <small>
                        {item === "Academic"
                          ? "Courses, exams, departments"
                          : item === "Administration"
                            ? "University services and offices"
                            : "CCM will help route your case"}
                      </small>
                    </span>
                  </button>
                ),
              )}
            </div>
            {category === "Academic" && (
              <div className="field-block">
                <label htmlFor="academic-subcategory">
                  Academic subcategory<span className="required-mark"> *</span>
                </label>
                <select
                  id="academic-subcategory"
                  value={academicSubcategory}
                  onChange={(event) =>
                    changeAcademicSubcategory(
                      event.target.value as AcademicSubcategory,
                    )
                  }
                  disabled={componentsLoading}
                >
                  <option value="Core Academic">Core Academic</option>
                  <option value="Disciplinary Body">Disciplinary Body</option>
                </select>
              </div>
            )}
            {category === "Not sure" ? (
              <div className="route-note">
                <CircleHelp size={17} />
                <span>
                  <b>We’ll help find the right team.</b>
                  <small>
                    Your complaint will go to the Complaint Coordination
                    Mechanism (CCM) for review.
                  </small>
                </span>
              </div>
            ) : (
              <div className="field-block">
                <label htmlFor="complaint-component">
                  Choose a {componentLabel}
                  <span className="required-mark"> *</span>
                </label>
                <select
                  id="complaint-component"
                  value={componentId}
                  onChange={(event) => changeComponent(event.target.value)}
                  aria-invalid={validationAttempted && Boolean(componentError)}
                  aria-describedby={
                    validationAttempted && componentError
                      ? "component-error"
                      : "component-help"
                  }
                  disabled={componentsLoading || visibleComponents.length === 0}
                >
                  {visibleComponents.length === 0 && (
                    <option value="">
                      {componentsLoading
                        ? "Loading components…"
                        : "No components available"}
                    </option>
                  )}
                  {visibleComponents.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                {validationAttempted && componentError ? (
                  <small id="component-error" className="validation-error">
                    {componentError}
                  </small>
                ) : (
                  <small
                    id="component-help"
                    className="field-help"
                    role="status"
                  >
                    {!componentsLoading && visibleComponents.length === 0
                      ? unavailableMessage
                      : componentHelp}
                  </small>
                )}
              </div>
            )}
          </section>

          <section className="submit-card">
            <div className="submit-section-heading submit-details-heading">
              <span className="submit-step">2</span>
              <div>
                <h2>Tell us what happened</h2>
                <p>
                  Include the key details so the team can understand your
                  concern.
                </p>
              </div>
              {mobileLayout && (
                <button
                  ref={assistantTrigger}
                  type="button"
                  className="submit-assistant-trigger"
                  aria-label="Open writing assistant"
                  title="Open writing assistant"
                  onClick={() => assistantDialog.current?.showModal()}
                >
                  <Sparkles size={19} aria-hidden="true" />
                </button>
              )}
              {mobileLayout && <RoutingSuggestionPanel scope="student" text={description} mobileDialog />}
            </div>
            <div className="field-block">
              <label htmlFor="complaint-description">
                Complaint details<span className="required-mark"> *</span>
              </label>
              <textarea
                id="complaint-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Describe what happened, when it happened, and how it affected you…"
                rows={6}
                minLength={150}
                maxLength={20_000}
                aria-invalid={validationAttempted && Boolean(descriptionError)}
                aria-describedby={
                  validationAttempted && descriptionError
                    ? "description-error"
                    : "description-count"
                }
              />
              {validationAttempted && descriptionError && (
                <small id="description-error" className="validation-error">
                  {descriptionError}
                </small>
              )}
              <div className="field-footer">
                <small>
                  Provide at least 150 characters so the team has enough
                  context.
                </small>
                <small id="description-count">
                  {description.trim().length} / 150 minimum · 20,000 maximum
                </small>
              </div>
            </div>
            {mobileLayout && (
              <dialog
                ref={assistantDialog}
                className="submit-assistant-dialog"
                aria-labelledby="writing-assistant-heading"
                onClose={() => assistantTrigger.current?.focus()}
              >
                <button
                  type="button"
                  className="submit-assistant-close"
                  aria-label="Close writing assistant"
                  onClick={() => assistantDialog.current?.close()}
                >
                  ×
                </button>
                {writingAssistant}
              </dialog>
            )}
            {!mobileLayout && <RoutingSuggestionPanel scope="student" text={description} />}
            <div className="field-block priority-field">
              <label htmlFor="priority-hint">
                Priority hint <span className="optional-mark">Optional</span>
              </label>
              <select
                id="priority-hint"
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as PriorityHint | "")
                }
              >
                <option value="">No suggestion</option>
                {[...PRESET_PRIORITIES].reverse().map((item) => (
                  <option key={item}>{item}</option>
                ))}
              </select>
              <small className="field-help">
                This is only a suggestion. The case owner will set the actual
                priority.
              </small>
            </div>
            <div className="field-block">
              <div className="upload-label">
                <label>
                  Attachments <span className="optional-mark">Optional</span>
                </label>
                <span>Up to 5 files · 10 MB each</span>
              </div>
              <button
                type="button"
                className="upload-dropzone"
                onClick={() => fileInput.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault();
                  processFiles(Array.from(event.dataTransfer.files));
                }}
              >
                <span className="upload-icon">
                  <UploadCloud size={19} />
                </span>
                <span>
                  <b>Choose files or drag them here</b>
                  <small>PDF, PNG, JPG, or DOCX</small>
                </span>
                <span className="upload-browse">Browse files</span>
              </button>
              <input
                ref={fileInput}
                className="visually-hidden"
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                multiple
                onChange={addFiles}
                aria-label="Choose attachments"
              />
              {fileError && (
                <p className="file-error" role="alert">
                  {fileError}
                </p>
              )}
              {files.length > 0 && (
                <ul className="file-list">
                  {files.map(({ id, file }) => (
                    <li key={id}>
                      <span className="file-icon">
                        <FileText size={16} />
                      </span>
                      <span className="file-details">
                        <b>{file.name}</b>
                        <small>{formatSize(file.size)}</small>
                      </span>
                      <button
                        type="button"
                        className="remove-file"
                        aria-label={`Remove ${file.name}`}
                        onClick={() => removeFile(id)}
                      >
                        <Trash2 size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="submit-card">
            <div className="submit-section-heading">
              <span className="submit-step">3</span>
              <div>
                <h2>Choose how to share</h2>
                <p>You stay in control of who can see your identity.</p>
              </div>
            </div>
            <div
              className="identity-options"
              role="radiogroup"
              aria-label="Identity preference"
            >
              {[false, true].map((value) => (
                <button
                  type="button"
                  key={String(value)}
                  role="radio"
                  aria-checked={anonymous === value}
                  className={`identity-option ${anonymous === value ? "is-selected" : ""}`}
                  onClick={() => {
                    setAnonymous(value);
                    setAcknowledged(false);
                    setResolver("");
                  }}
                >
                  <span className="category-radio" />
                  <span className="identity-icon">
                    {value ? <ShieldCheck size={17} /> : <FileText size={17} />}
                  </span>
                  <span>
                    <b>
                      {value ? "Submit anonymously" : "Submit with my name"}
                    </b>
                    <small>
                      {value
                        ? "Your identity is hidden from complaint handlers"
                        : "Your name is shared with the team reviewing your case"}
                    </small>
                  </span>
                </button>
              ))}
            </div>
            {anonymous && (
              <div className="anonymous-details">
                <div className="privacy-callout">
                  <ShieldCheck size={18} />
                  <p>
                    <b>Your identity stays private.</b> It will be hidden from
                    resolvers, the Owner, and CCM, except for one resolver you
                    choose. For “Not sure,” you’ll choose after CCM routes your
                    complaint.
                  </p>
                </div>
                <label className="checkbox-row acknowledgement">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(event) => setAcknowledged(event.target.checked)}
                    aria-invalid={
                      validationAttempted && Boolean(acknowledgementError)
                    }
                    aria-describedby={
                      validationAttempted && acknowledgementError
                        ? "acknowledgement-error"
                        : undefined
                    }
                  />
                  <span>I understand how my identity will be shared.</span>
                </label>
                {validationAttempted && acknowledgementError && (
                  <small
                    id="acknowledgement-error"
                    className="validation-error"
                  >
                    {acknowledgementError}
                  </small>
                )}
                {category === "Not sure" ? (
                  <div className="route-note anonymous-route">
                    <CircleHelp size={16} />
                    <span>
                      <b>You’ll choose a resolver later.</b>
                      <small>
                        After CCM routes your case, you’ll be asked to select
                        one resolver who can see your identity.
                      </small>
                    </span>
                  </div>
                ) : (
                  <div className="field-block resolver-field">
                    <label htmlFor="identity-resolver">
                      Choose one resolver to see your identity
                      <span className="required-mark"> *</span>
                    </label>
                    <select
                      id="identity-resolver"
                      value={resolver}
                      onChange={(event) => setResolver(event.target.value)}
                      aria-invalid={
                        validationAttempted && Boolean(resolverError)
                      }
                      aria-describedby={
                        validationAttempted && resolverError
                          ? "resolver-error"
                          : undefined
                      }
                      disabled={resolversLoading || resolvers.length === 0}
                    >
                      <option value="">
                        {resolversLoading
                          ? "Loading resolvers…"
                          : "Select a resolver"}
                      </option>
                      {resolvers.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name} · {item.title}
                        </option>
                      ))}
                    </select>
                    {validationAttempted && resolverError && (
                      <small id="resolver-error" className="validation-error">
                        {resolverError}
                      </small>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          <section className="submit-card submit-options-card">
            <div className="submit-section-heading">
              <span className="submit-step">4</span>
              <div>
                <h2>Additional options</h2>
                <p>These choices are optional and can help your case.</p>
              </div>
            </div>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={publicOptIn}
                onChange={(event) => setPublicOptIn(event.target.checked)}
              />
              <span>
                <b>Allow on public dashboard</b>
                <small>
                  Signed-in users may see up to your full submitted description.
                  Admin controls the percentage and may change it later, including
                  for this complaint. Your account identity and attachments are
                  hidden, but details you write may identify you.
                </small>
              </span>
              <span className="default-off">Off by default</span>
            </label>
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={alreadyRaised}
                onChange={(event) => setAlreadyRaised(event.target.checked)}
              />
              <span>
                <b>Is this already raised?</b>
                <small>
                  Flag this for the case owner to review for a possible merge
                  with an existing complaint.
                </small>
              </span>
            </label>
          </section>
        </div>

        <aside className="submit-aside">
          {!mobileLayout && writingAssistant}
          {!mobileLayout && privacyPanel}
          <div className="submit-actions">
            <Button
              type="submit"
              className="submit-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? "Submitting…" : "Submit complaint"}{" "}
              {!isSubmitting && <ArrowRight size={15} />}
            </Button>
            <p>
              <Paperclip size={13} /> You can review your details before they’re
              shared.
            </p>
            <small>
              Your complaint and attachments are submitted securely.
            </small>
          </div>
        </aside>
      </form>
    </main>
  );
}
