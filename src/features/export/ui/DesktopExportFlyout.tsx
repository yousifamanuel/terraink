import { useEffect, useState } from "react";
import { useExport } from "@/features/export/application/useExport";
import type { ExportFormat } from "@/features/export/domain/types";
import { useTranslation } from "react-i18next";
import { DownloadIcon, LoaderIcon } from "@/shared/ui/Icons";
import ExportResolutionModal from "./ExportResolutionModal";

const FLYOUT_FORMATS: { format: ExportFormat; label: string }[] = [
  { format: "svg", label: "RSVG" },
  { format: "pdf", label: "PDF" },
];

export default function DesktopExportFlyout() {
  const { t } = useTranslation();
  const { isExporting, exportPoster } = useExport();
  const [activeFormat, setActiveFormat] = useState<ExportFormat | null>(null);
  const [pendingFormat, setPendingFormat] = useState<ExportFormat | null>(null);

  useEffect(() => {
    if (!isExporting) setActiveFormat(null);
  }, [isExporting]);

  const runExport = (format: ExportFormat, downscale: boolean) => {
    setPendingFormat(null);
    setActiveFormat(format);
    void exportPoster(format, { downscale });
  };

  return (
    <div className={`desktop-export-fab${isExporting ? " is-exporting" : ""}`}>
      <div className="desktop-export-flyout">
        {FLYOUT_FORMATS.map(({ format, label }) => (
          <button
            key={format}
            type="button"
            className={`desktop-export-btn desktop-export-btn--${format}`}
            disabled={isExporting}
            onClick={() => setPendingFormat(format)}
          >
            {isExporting && activeFormat === format
              ? <LoaderIcon className="desktop-export-btn-icon is-spinning" />
              : <DownloadIcon className="desktop-export-btn-icon" />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      <button
        type="button"
        className="desktop-export-btn desktop-export-btn--primary"
        disabled={isExporting}
        onClick={() => setPendingFormat("png")}
      >
        {isExporting && activeFormat === "png"
          ? <LoaderIcon className="desktop-export-btn-icon is-spinning" />
          : <DownloadIcon className="desktop-export-btn-icon" />}
        <span className="desktop-export-label-default">{t("export.flyout.download")}</span>
        <span className="desktop-export-label-hover">PNG</span>
      </button>
      {pendingFormat ? (
        <ExportResolutionModal
          onChoose={(downscale) => runExport(pendingFormat, downscale)}
          onCancel={() => setPendingFormat(null)}
        />
      ) : null}
    </div>
  );
}
