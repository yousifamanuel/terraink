import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ADSENSE_AD_CLIENT, IS_DEV_SERVER } from "@/core/config";

/** "removed": taken out because the panel around it was closed. */
export type AdStatus = "filled" | "unfilled" | "removed";

interface AdUnitProps {
  /** Shown on the dev server's placeholder. */
  name: string;
  slot: string;
  /** Whether this ad type is enabled (driven by its VITE_ADS_*_ENABLED flag). */
  enabled?: boolean;
  /** A set width; without it the ad is as wide as its place. */
  width?: number;
  /** A set height; without it the ad network picks one. */
  height?: number;
  /** Height of the placeholder when there is no set one. */
  placeholderHeight?: number;
  onStatusChange?: (status: AdStatus) => void;
  /** The layout key of an in-feed unit; makes this one an in-feed ad. */
  layoutKey?: string;
  className?: string;
}

/**
 * One ad. The dev server always shows a placeholder and never a real ad;
 * builds show the real ad, or nothing when it is off, not set up or unfilled.
 */
export default function AdUnit({
  name,
  slot,
  enabled = true,
  width,
  height,
  placeholderHeight = 100,
  onStatusChange,
  layoutKey,
  className,
}: AdUnitProps) {
  const { t } = useTranslation();
  const wrapRef = useRef<HTMLDivElement>(null);
  const insRef = useRef<HTMLModElement>(null);
  const pushed = useRef(false);
  const onStatusRef = useRef(onStatusChange);
  onStatusRef.current = onStatusChange;
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  const isActive = IS_DEV_SERVER || (enabled && Boolean(ADSENSE_AD_CLIENT && slot));

  // Request the ad only once its place is on screen: a hidden panel has no
  // width, and an ad nobody sees should not count as shown.
  useEffect(() => {
    const el = wrapRef.current;
    if (!isActive || ready || !el) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting) && el.offsetWidth > 0) {
        setReady(true);
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [isActive, ready]);

  // Ads must not stay in the page unseen: when the panel around this one is
  // closed, the ad is taken out, and a new one is requested on reopening.
  useEffect(() => {
    const el = wrapRef.current;
    if (!ready || !el) return;
    const observer = new ResizeObserver(() => {
      if (el.offsetWidth > 0) return;
      pushed.current = false;
      setReady(false);
      onStatusRef.current?.("removed");
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    if (ready && IS_DEV_SERVER) onStatusRef.current?.("filled");
  }, [ready]);

  // Push exactly once, only after the <ins> is mounted with a real width.
  useEffect(() => {
    const ins = insRef.current;
    if (!ready || pushed.current || !ins) return;
    pushed.current = true;

    try {
      ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({});
    } catch {
      // ignore — ad blocker or script not yet loaded
    }

    // Hide the slot only when AdSense explicitly reports it unfilled.
    const statusObserver = new MutationObserver(() => {
      const status = ins.getAttribute("data-ad-status");
      if (status !== "filled" && status !== "unfilled") return;
      if (status === "unfilled") setHidden(true);
      onStatusRef.current?.(status);
    });
    statusObserver.observe(ins, {
      attributes: true,
      attributeFilter: ["data-ad-status"],
    });
    return () => statusObserver.disconnect();
  }, [ready]);

  if (!isActive || hidden) return null;

  const renderAd = () => {
    if (IS_DEV_SERVER) {
      return (
        <div
          className="ad-placeholder"
          style={{ width, height: height ?? placeholderHeight }}
        >
          <strong>{name}</strong>
          <span>
            {width ?? "full width"} × {height ?? "dynamic height"}
          </span>
        </div>
      );
    }
    // In-feed, set-height and dynamic units need different attributes.
    const formatProps = layoutKey
      ? { "data-ad-format": "fluid", "data-ad-layout-key": layoutKey }
      : height
        ? {}
        : { "data-ad-format": "auto", "data-full-width-responsive": "true" };
    return (
      <ins
        ref={insRef}
        className="adsbygoogle"
        style={{ display: "block", width: width ?? "100%", height }}
        data-ad-client={ADSENSE_AD_CLIENT}
        data-ad-slot={slot}
        {...formatProps}
      />
    );
  };

  // The wrapper always renders (empty at first), so it can be watched before
  // the ad itself is in the page.
  return (
    <div ref={wrapRef} className="ad-unit">
      {ready && (
        <div className={`ad-unit-slot${className ? ` ${className}` : ""}`}>
          <p className="panel-ad-label">{t("shell.ad.label")}</p>
          {renderAd()}
        </div>
      )}
    </div>
  );
}
