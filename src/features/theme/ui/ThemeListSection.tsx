import type { ReactNode, RefObject } from "react";

interface ThemeListSectionProps {
  title: string;
  ariaLabel?: string;
  cards: ReactNode[];
  /** Shown in place of the cards; without it an empty section is left out. */
  emptyText?: string;
  className?: string;
  listClassName?: string;
  listRef?: RefObject<HTMLDivElement>;
  /** Before the cards, e.g. the labels of the card row on phones. */
  leading?: ReactNode;
  /** After the cards, e.g. an ad. */
  children?: ReactNode;
}

/** A titled list of theme cards: favorites, saved, built-in or a filter's. */
export default function ThemeListSection({
  title,
  ariaLabel = title,
  cards,
  emptyText,
  className = "",
  listClassName = "",
  listRef,
  leading,
  children,
}: ThemeListSectionProps) {
  if (cards.length === 0 && !emptyText) return null;

  return (
    <section className={`theme-section ${className}`}>
      <h3 className="theme-section-heading">{title}</h3>
      <div
        className={`theme-card-list card-scroll-list ${listClassName}`}
        role="list"
        aria-label={ariaLabel}
        ref={listRef}
      >
        {leading}
        {cards.length > 0 ? (
          cards
        ) : (
          <div className="theme-list-empty" role="status">
            <p className="theme-list-empty-text">{emptyText}</p>
          </div>
        )}
        {children}
      </div>
    </section>
  );
}
