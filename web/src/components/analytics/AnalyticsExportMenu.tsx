import { useEffect, useRef, useState, type ReactElement } from "react";
import { ChevronDown, Download } from "lucide-react";
import { Button } from "../ui/button";

type ExportFormat = "csv" | "pdf";

export function AnalyticsExportMenu({ available, exporting, onExport }: {
  available: boolean;
  exporting: ExportFormat | null;
  onExport: (format: ExportFormat) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!available || exporting) setOpen(false);
  }, [available, exporting]);

  useEffect(() => {
    if (!open) return;
    function closeOutside(event: PointerEvent): void {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, [open]);

  function choose(format: ExportFormat): void {
    setOpen(false);
    containerRef.current?.querySelector("button")?.focus();
    onExport(format);
  }

  return <div className="analytics-export-menu" ref={containerRef} onBlur={(event): void => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={(event): void => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      containerRef.current?.querySelector("button")?.focus();
    }
  }}>
    <Button variant="secondary" aria-expanded={available && open} aria-controls="analytics-export-options" disabled={!available || !!exporting} onClick={(): void => setOpen((value) => !value)}>
      <Download size={16} aria-hidden="true" />{exporting ? `Preparing ${exporting.toUpperCase()}…` : "Download report"}<ChevronDown size={16} aria-hidden="true" />
    </Button>
    {available && open && <div className="analytics-export-options" id="analytics-export-options" role="group" aria-label="Download format">
      <button type="button" onClick={(): void => choose("csv")}><strong>CSV</strong><span>Open in a spreadsheet</span></button>
      <button type="button" onClick={(): void => choose("pdf")}><strong>PDF</strong><span>Read or print the report</span></button>
    </div>}
  </div>;
}
