import type { CSSProperties } from "react";
import { useTranslation } from "react-i18next";
import type { Campaign } from "../application/activeCampaign";

interface CampaignIntroProps {
  campaign: Campaign;
  /** Whether the campaign is on, and turning it on or off. */
  isOn: boolean;
  onToggle: (on: boolean) => void;
}

/**
 * Announcement at the top of the startup window while a campaign is on,
 * painted in its main theme's colors, with a switch to turn it off.
 */
export default function CampaignIntro({ campaign, isOn, onToggle }: CampaignIntroProps) {
  const { t, i18n } = useTranslation();
  // Sentences mixing Latin names into right-to-left text (Arabic) need their
  // own direction; the window's layout stays left-to-right.
  const dir = i18n.dir(i18n.language);
  const style = {
    "--campaign-bg": campaign.colors.bg,
    "--campaign-text": campaign.colors.text,
    "--campaign-accent": campaign.colors.accent,
  } as CSSProperties;

  return (
    <div className="campaign-intro" style={style}>
      <p className="campaign-intro-title" dir={dir}>
        {t("campaigns.intro.title", { name: campaign.name })}
      </p>
      <p className="campaign-intro-hint" dir={dir}>{t("campaigns.intro.hint")}</p>
      <label className="campaign-intro-switch">
        <span dir={dir}>{t("campaigns.intro.switch", { name: campaign.name })}</span>
        <span className="theme-switch">
          <input
            type="checkbox"
            checked={isOn}
            onChange={(event) => onToggle(event.target.checked)}
          />
          <span className="theme-switch-track" aria-hidden="true" />
        </span>
      </label>
      <p className="campaign-intro-hint" dir={dir}>{t("campaigns.intro.tabHint")}</p>
    </div>
  );
}
