import { useEffect, useRef, useState } from "react";
import {
  ADS_SIDEBAR_ENABLED,
  AD_SIDEBAR_DESKTOP,
  AD_SIDEBAR_DESKTOP_2,
} from "@/core/config";
import AdUnit, { type AdStatus } from "@/shared/ui/AdUnit";
import {
  SIDEBAR_AD_GAP_PX,
  SIDEBAR_AD_WIDTH_PX,
  TALL_AD_HEIGHT_PX,
  fitsSidebar,
  pickSidebarAd,
  pickSidebarAdHeight,
  type SidebarAdSize,
} from "../domain/adSizes";

/**
 * The ads beside the poster on desktop. Once the first one has loaded,
 * the height it left decides about a second one.
 */
export default function SidebarAds() {
  const roomRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  /** Known once the first ad has loaded; 0 when there was none to show. */
  const [firstHeight, setFirstHeight] = useState<number | null>(null);

  useEffect(() => {
    const el = roomRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setRoom(el.clientHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="sidebar-ads" ref={roomRef}>
      <SidebarAd
        name="Sidebar Desktop"
        slot={AD_SIDEBAR_DESKTOP}
        room={room}
        onHeightChange={setFirstHeight}
      />
      {firstHeight !== null ? (
        <SidebarAd
          name="Sidebar Desktop 2"
          slot={AD_SIDEBAR_DESKTOP_2}
          room={room - (firstHeight ? firstHeight + SIDEBAR_AD_GAP_PX : 0)}
        />
      ) : null}
    </div>
  );
}

interface SidebarAdProps {
  name: string;
  slot: string;
  /** Free height for the ad and its frame. */
  room: number;
  /** Height with the frame; null while loading, 0 when there is no ad. */
  onHeightChange?: (height: number | null) => void;
}

/**
 * One sidebar ad. A loaded ad stays as long as it fits; when it is or gets too
 * tall, a smaller one replaces it, so no ad reaches the download button.
 */
function SidebarAd({ name, slot, room, onHeightChange }: SidebarAdProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<SidebarAdSize | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const onHeightRef = useRef(onHeightChange);
  onHeightRef.current = onHeightChange;

  useEffect(() => onHeightRef.current?.(height), [height]);

  useEffect(() => {
    if (height === 0) return;
    if (!size) {
      setSize(pickSidebarAd(room));
      return;
    }
    const isTooTall =
      (height ?? 0) > room || (size !== "dynamic" && !fitsSidebar(size, room));
    if (isTooTall) {
      setSize(pickSidebarAdHeight(room));
      setHeight(null);
    }
  }, [size, height, room]);

  // The ad network may still change the height after it has answered.
  const isLoaded = Boolean(height);
  useEffect(() => {
    const el = ref.current;
    if (!el || !isLoaded) return;
    const observer = new ResizeObserver(() => {
      if (el.offsetHeight > 0) setHeight(el.offsetHeight);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoaded, size]);

  const handleStatus = (status: AdStatus) => {
    if (status === "removed") setHeight(null);
    else setHeight(status === "filled" ? (ref.current?.offsetHeight ?? 0) : 0);
  };

  if (!size || height === 0) return null;

  return (
    <div className="sidebar-ad" ref={ref}>
      <AdUnit
        key={size}
        name={name}
        slot={slot}
        enabled={ADS_SIDEBAR_ENABLED}
        width={SIDEBAR_AD_WIDTH_PX}
        height={size === "dynamic" ? undefined : size}
        placeholderHeight={TALL_AD_HEIGHT_PX}
        onStatusChange={handleStatus}
        className="sidebar-ad-slot"
      />
    </div>
  );
}
