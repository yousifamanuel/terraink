import { ADS_MAP_MOBILE_ENABLED, AD_SLOT_MAP_MOBILE } from "@/core/config";
import AdUnit from "@/shared/ui/AdUnit";

/** A large ad below the map on phones; the ad network picks its size. */
export default function MapMobileAd() {
  return (
    <AdUnit
      name="Map Mobile"
      slot={AD_SLOT_MAP_MOBILE}
      enabled={ADS_MAP_MOBILE_ENABLED}
      placeholderHeight={300}
      className="map-mobile-ad-slot"
    />
  );
}
