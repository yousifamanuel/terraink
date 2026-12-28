import {
  ADS_LIST_ENABLED,
  AD_LIST_UNITS_DESKTOP,
  AD_SLOT_FEED_MOBILE,
} from "@/core/config";
import { useIsDesktopLayout } from "@/shared/hooks/useIsDesktopLayout";
import AdUnit from "@/shared/ui/AdUnit";
import {
  MEDIUM_AD_HEIGHT_PX,
  MEDIUM_AD_WIDTH_PX,
  SMALL_AD_HEIGHT_PX,
} from "../domain/adSizes";
import { pickListAd } from "../domain/listAd";

/** Drawn once per visit, so the kind of ad stays the same while the app is open. */
const VISIT_DRAW = Math.random();

interface ListAdProps {
  /** Place in a flex list. */
  order?: number;
}

/** One ad in a list of cards: in-feed or display by chance, on phones a low display one. */
export default function ListAd({ order }: ListAdProps) {
  const isDesktop = useIsDesktopLayout();

  return (
    <div className="list-ad" role="listitem" style={{ order }}>
      {isDesktop ? <DesktopListAd /> : <MobileListAd />}
    </div>
  );
}

function DesktopListAd() {
  const { infeed, feed } = AD_LIST_UNITS_DESKTOP;
  return pickListAd({ infeed, feed }, VISIT_DRAW) === "infeed" ? (
    <AdUnit name="Infeed Desktop" enabled={ADS_LIST_ENABLED} {...infeed} />
  ) : (
    <AdUnit
      name="Feed Desktop"
      enabled={ADS_LIST_ENABLED}
      slot={feed.slot}
      width={MEDIUM_AD_WIDTH_PX}
      height={MEDIUM_AD_HEIGHT_PX}
    />
  );
}

function MobileListAd() {
  return (
    <AdUnit
      name="Feed Mobile"
      enabled={ADS_LIST_ENABLED}
      slot={AD_SLOT_FEED_MOBILE}
      height={SMALL_AD_HEIGHT_PX}
    />
  );
}
