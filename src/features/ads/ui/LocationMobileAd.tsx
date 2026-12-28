import {
  ADS_LOCATION_MOBILE_ENABLED,
  AD_SLOT_LOCATION_MOBILE,
} from "@/core/config";
import AdUnit from "@/shared/ui/AdUnit";
import { SMALL_AD_HEIGHT_PX } from "../domain/adSizes";

/** A small ad between the location search and the map on phones. */
export default function LocationMobileAd() {
  return (
    <AdUnit
      name="Location Mobile"
      slot={AD_SLOT_LOCATION_MOBILE}
      enabled={ADS_LOCATION_MOBILE_ENABLED}
      height={SMALL_AD_HEIGHT_PX}
      className="location-mobile-ad-slot"
    />
  );
}
