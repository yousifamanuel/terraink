import { useTranslation } from "react-i18next";
import type { ThemeOption } from "../domain/types";
import { pickPreviewColors } from "../domain/previewColors";
import { StarIcon, StarOutlineIcon, TrashIcon } from "@/shared/ui/Icons";

interface ThemeCardProps {
  /** Place in a flex list, when it differs from the place in the page. */
  order?: number;
  themeOption: ThemeOption | null;
  onClick?: () => void;
  isSelected?: boolean;
  showFullPalette?: boolean;
  onDelete?: () => void;
  deleteAriaLabel?: string;
  /** Shows a star in the corner to mark the theme as a favorite. */
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

export default function ThemeCard({
  order,
  themeOption,
  onClick,
  isSelected = false,
  showFullPalette = false,
  onDelete,
  deleteAriaLabel,
  isFavorite = false,
  onToggleFavorite,
}: ThemeCardProps) {
  const { t } = useTranslation();
  if (!themeOption) {
    return null;
  }

  // The full palette, or the card colors (made at build time for built-in
  // themes, worked out here for saved and edited ones).
  const palette = showFullPalette
    ? [...new Set((themeOption.palette ?? []).filter(Boolean))]
    : (themeOption.preview ?? pickPreviewColors(themeOption.palette ?? []));
  const className = [
    "theme-card",
    isSelected ? "is-selected" : "",
    onDelete ? "theme-card--deletable" : "",
    onToggleFavorite ? "theme-card--favoritable" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const isWrapped = Boolean(onDelete || onToggleFavorite);
  const cardButton = (
    <button
      type="button"
      className={className}
      style={isWrapped ? undefined : { order }}
      onClick={onClick}
      aria-pressed={isSelected}
      aria-label={themeOption.name}
    >
      <div
        className={[
          "theme-card-palette",
          showFullPalette ? "theme-card-palette--full" : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-hidden="true"
      >
        {palette.map((color, index) => (
          <span
            key={`${themeOption.id}-${color}-${index}`}
            className="theme-card-swatch"
            style={{ backgroundColor: color }}
            title={color}
          />
        ))}
      </div>
      <span className="theme-card-name-shadow" aria-hidden="true" />
      <p className="theme-card-name">{themeOption.name}</p>
    </button>
  );

  if (!isWrapped) return cardButton;

  return (
    <div className="theme-card-wrap" style={{ order }}>
      {cardButton}
      {onToggleFavorite ? (
        <button
          type="button"
          className={`theme-card-favorite${isFavorite ? " is-active" : ""}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite();
          }}
          aria-pressed={isFavorite}
          aria-label={t(
            isFavorite ? "theme.card.favoriteRemove" : "theme.card.favoriteAdd",
            { name: themeOption.name },
          )}
          title={t(isFavorite ? "theme.card.favoriteRemove" : "theme.card.favoriteAdd", {
            name: themeOption.name,
          })}
        >
          {isFavorite ? <StarIcon /> : <StarOutlineIcon />}
        </button>
      ) : null}
      {onDelete ? (
      <button
        type="button"
        className="theme-card-delete"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        aria-label={deleteAriaLabel ?? t("theme.card.deleteAria", { name: themeOption.name })}
      >
        <TrashIcon />
      </button>
      ) : null}
    </div>
  );
}
