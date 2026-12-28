import { useEffect, useRef, useState } from "react";
import {
  ADS_SIDEBAR_ENABLED,
  AD_SLOT_SIDEBAR,
  AD_SLOT_SIDEBAR_SECOND,
} from "@/core/config";
import AdUnit from "@/shared/ui/AdUnit";
import {
  SIDEBAR_AD_FRAME_PX,
  SIDEBAR_AD_GAP_PX,
  SIDEBAR_AD_WIDTH_PX,
  TALL_AD_HEIGHT_PX,
  pickFirstSidebarAd,
  pickSidebarAd,
} from "../domain/adSizes";

/**
 * The ads below the settings card on desktop. Once the first one has loaded,
 * the height it left decides about a second one. A loaded ad stays as long as
 * it fits; in a window that got too small for it, a smaller one replaces it,
 * so no ad reaches the download button.
 */
export default function SidebarAds() {
  const roomRef = useRef<HTMLDivElement>(null);
  const firstRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  const [first, setFirst] = useState<number | "dynamic" | null>(null);
  const [second, setSecond] = useState<number | null>(null);
  /** Known once the first ad has loaded; 0 when there was none to show. */
  const [firstHeight, setFirstHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = roomRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setRoom(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!first) {
      setFirst(pickFirstSidebarAd(room));
    } else if (firstHeight !== null && firstHeight > room) {
      setFirst(pickSidebarAd(room));
      setFirstHeight(null);
    }
  }, [first, firstHeight, room]);

  // The ad network may still change the height after it has answered.
  const isFirstLoaded = firstHeight !== null && firstHeight > 0;
  useEffect(() => {
    const el = firstRef.current;
    if (!el || !isFirstLoaded) return;
    const observer = new ResizeObserver(() => {
      if (el.offsetHeight > 0) setFirstHeight(el.offsetHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isFirstLoaded]);

  useEffect(() => {
    if (firstHeight === null) return;
    const left = room - (firstHeight ? firstHeight + SIDEBAR_AD_GAP_PX : 0);
    setSecond((current) =>
      current && current + SIDEBAR_AD_FRAME_PX <= left
        ? current
        : pickSidebarAd(left),
    );
  }, [firstHeight, room]);

  return (
    <div className="sidebar-ads" ref={roomRef}>
      {first && firstHeight !== 0 ? (
        <div className="sidebar-ad" ref={firstRef}>
          <AdUnit
            key={first}
            name="Sidebar Desktop"
            slot={AD_SLOT_SIDEBAR}
            enabled={ADS_SIDEBAR_ENABLED}
            width={SIDEBAR_AD_WIDTH_PX}
            height={first === "dynamic" ? undefined : first}
            placeholderHeight={TALL_AD_HEIGHT_PX}
            onStatusChange={(status) =>
              setFirstHeight(
                status === "removed"
                  ? null
                  : status === "filled"
                    ? (firstRef.current?.offsetHeight ?? 0)
                    : 0,
              )
            }
            className="sidebar-ad-slot"
          />
        </div>
      ) : null}
      {second && firstHeight !== null ? (
        <div className="sidebar-ad">
          <AdUnit
            key={second}
            name="Sidebar Desktop 2"
            slot={AD_SLOT_SIDEBAR_SECOND}
            enabled={ADS_SIDEBAR_ENABLED}
            width={SIDEBAR_AD_WIDTH_PX}
            height={second}
            className="sidebar-ad-slot"
          />
        </div>
      ) : null}
    </div>
  );
}
