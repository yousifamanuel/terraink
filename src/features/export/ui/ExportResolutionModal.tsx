import { useTranslation } from "react-i18next";

interface ExportResolutionModalProps {
  onChoose: (downscale: boolean) => void;
  onCancel: () => void;
}

export default function ExportResolutionModal({
  onChoose,
  onCancel,
}: ExportResolutionModalProps) {
  const { t } = useTranslation();

  return (
    <div className="export-modal-backdrop export-resolution-backdrop" role="presentation" onClick={onCancel}>
      <div
        className="export-modal export-resolution-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-resolution-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="export-modal-header">
          <h3 id="export-resolution-title">{t("export.resolution.title")}</h3>
        </div>
        <p className="export-resolution-description">{t("export.resolution.description")}</p>
        <div className="export-modal-actions">
          <button type="button" className="export-modal-option export-resolution-option" onClick={() => onChoose(true)}>
            <span>{t("export.resolution.optimized")}</span>
            <small>{t("export.resolution.optimizedDescription")}</small>
          </button>
          <button type="button" className="export-modal-option export-resolution-option" onClick={() => onChoose(false)}>
            <span>{t("export.resolution.full")}</span>
            <small>{t("export.resolution.fullDescription")}</small>
          </button>
        </div>
        <button type="button" className="export-resolution-cancel" onClick={onCancel}>
          {t("export.resolution.cancel")}
        </button>
      </div>
    </div>
  );
}
