import type { ReactNode } from "react";

/** Length of the poster's shorter side in the units of a line drawing. */
export const LINE_UNITS = 1000;

/** Poster size in those units for a width ÷ height aspect. */
export function posterLineBox(aspect: number): { width: number; height: number } {
  return { width: LINE_UNITS * Math.max(1, aspect), height: LINE_UNITS * Math.max(1, 1 / aspect) };
}

interface PosterLinesProps {
  /** Poster width ÷ height. */
  aspect: number;
  /** Lines of the title block lie above the decoration. */
  isText?: boolean;
  children: ReactNode;
}

/**
 * Lines drawn as vectors in poster units. CSS borders are rounded to whole
 * pixels, so thin ones would look thicker or thinner than in the export.
 */
export default function PosterLines({ aspect, isText = false, children }: PosterLinesProps) {
  const { width, height } = posterLineBox(aspect);
  return (
    <svg
      className={`poster-lines${isText ? " poster-lines--text" : ""}`}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}
