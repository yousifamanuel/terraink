import { ADS_LIST_ENABLED, AD_LIST_SLOTS } from "@/core/config";
import { useIsDesktopLayout } from "@/shared/hooks/useIsDesktopLayout";
import AdUnit from "@/shared/ui/AdUnit";
import {
  MEDIUM_AD_HEIGHT_PX,
  MEDIUM_AD_WIDTH_PX,
  SMALL_AD_HEIGHT_PX,
} from "../domain/adSizes";
import { LIST_AD_NAMES, type AdList } from "../domain/listAd";

interface ListAdProps {
  list: AdList;
  /** Place in a flex list. */
  order?: number;
}

/** The one ad in a list of cards; each list has its own units. */
export default function ListAd({ list, order }: ListAdProps) {
  const isDesktop = useIsDesktopLayout();
  const device = isDesktop ? "desktop" : "mobile";

  return (
    <div className="list-ad" role="listitem" style={{ order }}>
      <AdUnit
        key={device}
        name={LIST_AD_NAMES[list][device]}
        enabled={ADS_LIST_ENABLED}
        slot={AD_LIST_SLOTS[list][device]}
        width={isDesktop ? MEDIUM_AD_WIDTH_PX : undefined}
        height={isDesktop ? MEDIUM_AD_HEIGHT_PX : SMALL_AD_HEIGHT_PX}
      />
    </div>
  );
}
