import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { POSTER_FORMAT_TRANSITION_MS } from "@/core/config";
import { loadLayoutAnimationEnabled } from "@/core/services";

interface Size {
  width: number;
  height: number;
}

const EASING = "cubic-bezier(0.4, 0, 0.2, 1)";

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

const measure = (element: HTMLElement): Size => {
  const { width, height } = element.getBoundingClientRect();
  return { width, height };
};

/**
 * Reports the poster's width to the map and animates the frame when the
 * poster format changes.
 *
 * Only the frame moves from the old size to the new one. The map takes its
 * final size at once and is scaled to fill the frame meanwhile, so it is
 * drawn once instead of on every step.
 */
export function usePosterFrameSize(
  frameRef: RefObject<HTMLDivElement | null>,
  aspect: number,
  setContainerWidth: (px: number) => void,
) {
  const lastSizeRef = useRef<Size | null>(null);
  const animationsRef = useRef<Animation[]>([]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    const observer = new ResizeObserver(([entry]) => {
      if (animationsRef.current.length > 0) return;
      lastSizeRef.current = measure(frame);
      setContainerWidth(entry.contentRect.width);
    });

    observer.observe(frame);
    return () => observer.disconnect();
  }, [frameRef, setContainerWidth]);

  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    // A change during a running transition continues from where it is now.
    const from = animationsRef.current.length > 0 ? measure(frame) : lastSizeRef.current;
    const stop = () => {
      animationsRef.current.forEach((animation) => animation.cancel());
      animationsRef.current = [];
      delete frame.dataset.changingFormat;
    };
    stop();

    const to = measure(frame);
    lastSizeRef.current = to;
    const stage = frame.querySelector<HTMLElement>(".map-stage");
    const isSameSize =
      !from ||
      (Math.abs(from.width - to.width) < 1 && Math.abs(from.height - to.height) < 1);
    if (isSameSize || !stage || !to.width || !to.height) return;
    if (!loadLayoutAnimationEnabled() || prefersReducedMotion()) return;

    // The map fills the frame inside its border.
    const borderX = frame.offsetWidth - frame.clientWidth;
    const borderY = frame.offsetHeight - frame.clientHeight;
    const inner = (size: Size): Size => ({
      width: size.width - borderX,
      height: size.height - borderY,
    });
    const start = inner(from);
    const end = inner(to);
    const scale = Math.max(start.width / end.width, start.height / end.height);
    const offsetX = (start.width - end.width * scale) / 2;
    const offsetY = (start.height - end.height * scale) / 2;
    const mapSize = { width: `${end.width}px`, height: `${end.height}px` };

    setContainerWidth(end.width);
    frame.dataset.changingFormat = "";

    const options = { duration: POSTER_FORMAT_TRANSITION_MS, easing: EASING };
    const frameAnimation = frame.animate(
      [from, to].map(({ width, height }) => ({ width: `${width}px`, height: `${height}px` })),
      options,
    );
    const mapAnimation = stage.animate(
      [
        { ...mapSize, transform: `translate(${offsetX}px, ${offsetY}px) scale(${scale})` },
        { ...mapSize, transform: "translate(0px, 0px) scale(1)" },
      ],
      options,
    );
    animationsRef.current = [frameAnimation, mapAnimation];

    frameAnimation.onfinish = () => {
      stop();
      // The window may have changed size in the meantime.
      lastSizeRef.current = measure(frame);
      setContainerWidth(lastSizeRef.current.width - borderX);
    };
  }, [aspect, frameRef, setContainerWidth]);

  useEffect(
    () => () => {
      animationsRef.current.forEach((animation) => animation.cancel());
      animationsRef.current = [];
    },
    [],
  );
}
