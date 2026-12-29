import { useTranslation } from "react-i18next";
import type { MobileTab } from "@/shared/ui/MobileNavBar";
import { openPanelTab } from "@/shared/ui/openPanelTab";

interface SettingsCardProps {
  theme: string;
  layout: string;
  posterSize: string;
  markers: string;
}

interface SettingsCardItem {
  id: string;
  /** The side-panel tab where this setting is changed. */
  tab: MobileTab;
  label: string;
  value: string;
}

/**
 * The current settings on desktop, in the bottom left corner; each one opens
 * its tab.
 */
export default function SettingsCard({
  theme,
  layout,
  posterSize,
  markers,
}: SettingsCardProps) {
  const { t } = useTranslation();
  const items: SettingsCardItem[] = [
    { id: "theme", tab: "theme", label: t("poster.info.theme"), value: theme },
    { id: "layout", tab: "layout", label: t("poster.info.layout"), value: layout },
    { id: "size", tab: "layout", label: t("poster.info.posterSize"), value: posterSize },
    { id: "markers", tab: "markers", label: t("poster.info.markers"), value: markers },
  ];

  return (
    <section className="settings-card" aria-label={t("poster.info.ariaLabel")}>
      {items.map(({ id, tab, label, value }) => (
        <button
          key={id}
          type="button"
          className="settings-card-item"
          onClick={() => openPanelTab(tab)}
          aria-label={`${label}: ${value}`}
          title={`${label}: ${value}`}
        >
          <span className="settings-card-label">{label}</span>
          <span className="settings-card-value">{value}</span>
        </button>
      ))}
    </section>
  );
}
