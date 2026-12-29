import {
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { ChevronDownIcon } from "@/shared/ui/Icons";

export interface SelectMenuOption {
  id: string;
  label: string;
  /** Any CSS background; fills the option's left end. */
  color?: string;
  /** Shown in the same place when there is no color. */
  icon?: ReactNode;
  /** Takes a whole row of the two-column list. */
  wide?: boolean;
}

interface SelectMenuProps {
  /** Read out before the current choice. */
  label: string;
  value: string;
  options: SelectMenuOption[];
  onChange: (id: string) => void;
}

const markStyle = (color?: string) =>
  color ? ({ "--mark-color": color } as CSSProperties) : undefined;

const itemClass = (base: string, option?: SelectMenuOption) =>
  `${base}${option?.color ? " has-color" : ""}${option?.icon ? " has-icon" : ""}`;

/** Styled dropdown whose options can carry a color mark or an icon. */
export default function SelectMenu({
  label,
  value,
  options,
  onChange,
}: SelectMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = options.find((option) => option.id === value);

  // The open list starts on the current choice, for the arrow keys.
  useEffect(() => {
    if (!isOpen) return;
    const list = listRef.current;
    list
      ?.querySelector<HTMLElement>('[aria-selected="true"]')
      ?.focus({ preventScroll: true });
    list?.scrollIntoView({ block: "nearest" });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    triggerRef.current?.focus({ preventScroll: true });
  };

  const handleKeyDown = (event: ReactKeyboardEvent) => {
    if (!isOpen) return;
    if (event.key === "Escape") {
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Tab") {
      setIsOpen(false);
      return;
    }
    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
    );
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = {
      ArrowDown: Math.min(index + 1, items.length - 1),
      ArrowRight: Math.min(index + 1, items.length - 1),
      ArrowUp: Math.max(index - 1, 0),
      ArrowLeft: Math.max(index - 1, 0),
      Home: 0,
      End: items.length - 1,
    }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    items[next]?.focus();
  };

  return (
    <div className="select-menu" ref={rootRef} onKeyDown={handleKeyDown}>
      <button
        ref={triggerRef}
        type="button"
        className={itemClass("select-menu-trigger", current)}
        style={markStyle(current?.color)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={isOpen ? listId : undefined}
        aria-label={`${label}: ${current?.label ?? ""}`}
        onClick={() => setIsOpen((open) => !open)}
      >
        {current?.icon}
        <span className="select-menu-text">{current?.label}</span>
        <ChevronDownIcon
          className={`select-menu-chevron${isOpen ? " is-open" : ""}`}
          aria-hidden="true"
        />
      </button>
      {isOpen ? (
        <div
          ref={listRef}
          id={listId}
          className="select-menu-list"
          role="listbox"
          aria-label={label}
        >
          {options.map((option) => (
            <button
              key={option.id}
              type="button"
              role="option"
              aria-selected={option.id === value}
              className={`${itemClass("select-menu-option", option)}${option.wide ? " is-wide" : ""}${option.id === value ? " is-selected" : ""}`}
              style={markStyle(option.color)}
              onClick={() => {
                onChange(option.id);
                close();
              }}
            >
              {option.icon}
              <span className="select-menu-text">{option.label}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
