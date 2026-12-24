import { useTranslation } from "react-i18next";
import { ResetIcon } from "./Icons";

interface SliderResetButtonProps {
  /** The slider's label, for screen readers. */
  label: string;
  onReset: () => void;
}

/** Small button beside a slider that puts its default back. */
export default function SliderResetButton({ label, onReset }: SliderResetButtonProps) {
  const { t } = useTranslation();
  return (
    <button
      type="button"
      className="slider-field-reset"
      title={t("shell.common.resetDefault")}
      aria-label={`${label}: ${t("shell.common.resetDefault")}`}
      onClick={(event) => {
        // Inside a <label> the click would also reach the slider.
        event.preventDefault();
        onReset();
      }}
    >
      <ResetIcon aria-hidden="true" />
    </button>
  );
}
