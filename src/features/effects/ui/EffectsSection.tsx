import { useTranslation } from "react-i18next";
import { usePosterContext } from "@/features/poster/ui/PosterContext";
import { useCampaignSwitch } from "@/features/campaigns/application/useCampaignSwitch";
import SegmentedControl from "@/shared/ui/SegmentedControl";
import { ShuffleIcon } from "@/shared/ui/Icons";
import { BORDER_FILLS, DECORATIONS, type BorderFillId } from "../domain/types";

/** Most swatches a campaign card shows. */
const MAX_SWATCHES = 8;
/** Shuffle seeds are picked from 1 to this number. */
const MAX_SHUFFLE_SEED = 1_000_000;

/** Campaigns to turn on or off, the decoration and the border pattern. */
export default function EffectsSection() {
  const { t } = useTranslation();
  const { state, dispatch } = usePosterContext();
  const { campaigns, active, setOn } = useCampaignSwitch();
  const { form } = state;

  const setBorderFill = (fill: BorderFillId) =>
    dispatch({
      type: "SET_FORM_FIELDS",
      // A pattern needs a border to show in.
      fields: fill === "plain" ? { borderFill: fill } : { borderFill: fill, showBorder: true },
    });

  return (
    <section className="panel-block effects-section">
      <p className="section-summary-label">{t("effects.campaigns")}</p>
      {campaigns.length === 0 ? (
        <p className="effects-empty">{t("effects.noCampaigns")}</p>
      ) : (
        <ul className="effects-campaigns">
          {campaigns.map((campaign) => {
            const isOn = active?.id === campaign.id;
            return (
              <li key={campaign.id}>
                <label className={`effects-campaign${isOn ? " is-on" : ""}`}>
                  <span className="effects-campaign-swatches" aria-hidden="true">
                    {campaign.swatches.slice(0, MAX_SWATCHES).map((color, index) => (
                      <i key={`${color}-${index}`} style={{ background: color }} />
                    ))}
                  </span>
                  <span className="effects-campaign-name">{campaign.name}</span>
                  <span className="theme-switch">
                    <input
                      type="checkbox"
                      checked={isOn}
                      aria-label={t("effects.campaignSwitch", { name: campaign.name })}
                      onChange={(event) => setOn(campaign, event.target.checked)}
                    />
                    <span className="theme-switch-track" aria-hidden="true" />
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="effects-group">
        <SegmentedControl
          label={t("effects.decoration")}
          value={form.decoration}
          columns={3}
          options={DECORATIONS.map((decoration) => ({
            value: decoration,
            label: t(`effects.decorations.${decoration}`),
          }))}
          onChange={(value) => dispatch({ type: "SET_FIELD", name: "decoration", value })}
        />
        <button
          type="button"
          className="segmented-control-btn effects-shuffle"
          disabled={form.decoration === "none"}
          onClick={() =>
            dispatch({
              type: "SET_FORM_FIELDS",
              fields: { decorationSeed: 1 + Math.floor(Math.random() * MAX_SHUFFLE_SEED) },
            })
          }
        >
          <ShuffleIcon aria-hidden="true" />
          {t("effects.shuffle")}
        </button>
      </div>

      <div className="effects-group">
        <SegmentedControl
          label={t("poster.typography.borderFill")}
          value={form.showBorder ? form.borderFill : "plain"}
          options={BORDER_FILLS.map((fill) => ({
            value: fill,
            label: t(`poster.typography.fill.${fill}`),
          }))}
          onChange={setBorderFill}
        />
      </div>
    </section>
  );
}
