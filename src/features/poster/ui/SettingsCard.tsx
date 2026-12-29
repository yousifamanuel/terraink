import { useTranslation } from "react-i18next";

interface SettingsCardProps {
  theme: string;
  layout: string;
  posterSize: string;
  markers: string;
}

/** The current settings on desktop, in the bottom left corner. */
export default function SettingsCard({
  theme,
  layout,
  posterSize,
  markers,
}: SettingsCardProps) {
  const { t } = useTranslation();
  const items = [
    { id: "theme", label: t("poster.info.theme"), value: theme },
    { id: "layout", label: t("poster.info.layout"), value: layout },
    { id: "size", label: t("poster.info.posterSize"), value: posterSize },
    { id: "markers", label: t("poster.info.markers"), value: markers },
  ];

  return (
    <section className="settings-card" aria-label={t("poster.info.ariaLabel")}>
      {items.map(({ id, label, value }) => (
        <div key={id} className="settings-card-item">
          <span className="settings-card-label">{label}</span>
          <span className="settings-card-value">{value}</span>
        </div>
      ))}
    </section>
  );
}
