import type React from "react";
import SliderResetButton from "./SliderResetButton";

type Range = [low: number, high: number];

interface RangeSliderFieldProps {
  label: string;
  /** Names of the two dots, for screen readers. */
  lowLabel: string;
  highLabel: string;
  value: Range;
  min: number;
  max: number;
  step?: number;
  /** Shown after the numbers, e.g. "px". */
  unit?: string;
  /** Number shown for a slider value, when they differ. */
  display?: (value: number) => number;
  defaultValue: Range;
  onChange: (value: Range) => void;
}

/** A labelled slider with two dots that pick the ends of a range. */
export default function RangeSliderField({
  label,
  lowLabel,
  highLabel,
  value,
  min,
  max,
  step = 1,
  unit = "",
  display = (shown) => shown,
  defaultValue,
  onChange,
}: RangeSliderFieldProps) {
  const [low, high] = value;
  const share = (at: number) => (max > min ? ((at - min) / (max - min)) * 100 : 0);
  const shared = { type: "range", min, max, step } as const;
  return (
    <div className="slider-field" role="group" aria-label={label}>
      <span className="slider-field-head">
        <span>{label}</span>
        <span className="slider-field-value">
          {display(low)}–{display(high)}
          {unit}
        </span>
      </span>
      <span className="slider-field-row">
        <span
          className="range-slider"
          style={
            { "--range-low": `${share(low)}%`, "--range-high": `${share(high)}%` } as React.CSSProperties
          }
        >
          <input
            {...shared}
            // On top in the upper half, or it is stuck below the other dot at the end.
            className={`distance-slider range-slider-input${share(low) > 50 ? " is-front" : ""}`}
            aria-label={`${label}: ${lowLabel}`}
            aria-valuetext={`${display(low)}${unit}`}
            value={low}
            onChange={(event) => onChange([Math.min(Number(event.target.value), high), high])}
          />
          <input
            {...shared}
            className="distance-slider range-slider-input"
            aria-label={`${label}: ${highLabel}`}
            aria-valuetext={`${display(high)}${unit}`}
            value={high}
            onChange={(event) => onChange([low, Math.max(Number(event.target.value), low)])}
          />
        </span>
        <SliderResetButton label={label} onReset={() => onChange(defaultValue)} />
      </span>
    </div>
  );
}
