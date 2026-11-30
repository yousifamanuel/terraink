import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { useTranslation } from "react-i18next";
import { useFileNameParts } from "@/features/export/application/useFileNameParts";
import {
  MAX_FILE_NAME_TEXT_LENGTH,
  MAX_FILE_NAME_TEXT_PARTS,
  moveFileNamePart,
  type FileNameField,
  type FileNamePart,
} from "@/features/export/domain/fileName";
import { AddIcon, CloseIcon } from "@/shared/ui/Icons";

/** Pointer travel (px) before a press on a chip becomes a drag. */
const DRAG_START_DISTANCE = 5;
/** How long chips take to slide to a new spot (ms). */
const SLIDE_MS = 160;

const FIELD_LABEL_KEYS: Record<FileNameField, string> = {
  title: "poster.typography.displayCity",
  subtitle: "poster.typography.displayCountry",
  theme: "settings.section.summaryTheme",
  date: "settings.fileName.date",
  time: "settings.fileName.time",
};

const partKey = (part: FileNamePart) =>
  part.kind === "field" ? part.field : part.id;

const prefersReducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

interface DragState {
  pointerId: number;
  index: number;
  startX: number;
  startY: number;
  moved: boolean;
  /** Copy of the chip that follows the pointer. */
  ghost: HTMLElement | null;
  /**
   * The chip that just made room. A wider chip can still be under the
   * pointer after the swap; it is skipped until the pointer leaves it,
   * so the two chips don't keep swapping back and forth.
   */
  lockKey: string | null;
}

/**
 * File name parts as small chips: tap one to turn it on or off, drag it to
 * move it. The empty field at the end adds the user's own text on Enter.
 */
export default function FileNameSetting() {
  const { t } = useTranslation();
  const { parts, setParts, resetParts, isDefault, preview } = useFileNameParts();
  const [dragKey, setDragKey] = useState<string | null>(null);
  const [newText, setNewText] = useState("");
  const dragRef = useRef<DragState | null>(null);
  // A drag may end with a click on a chip; this stops it from toggling.
  const skipClickRef = useRef(false);
  const rowRef = useRef<HTMLDivElement>(null);
  // Chip positions before a change, so the chips can slide to their new spots.
  const slideFromRef = useRef<Map<string, DOMRect> | null>(null);

  const textCount = parts.filter((part) => part.kind === "text").length;

  const chipElements = () => [
    ...(rowRef.current?.querySelectorAll<HTMLElement>("[data-part-key]") ?? []),
  ];

  function rememberPositions() {
    if (prefersReducedMotion()) return;
    slideFromRef.current = new Map(
      chipElements().map((el) => [el.dataset.partKey ?? "", el.getBoundingClientRect()]),
    );
  }

  // Slide every chip from where it was to where it is now.
  useLayoutEffect(() => {
    const before = slideFromRef.current;
    slideFromRef.current = null;
    if (!before) return;
    for (const el of chipElements()) {
      const from = before.get(el.dataset.partKey ?? "");
      if (!from) continue;
      el.style.transition = "none";
      el.style.transform = "";
      const to = el.getBoundingClientRect();
      const dx = from.left - to.left;
      const dy = from.top - to.top;
      if (!dx && !dy) continue;
      el.style.transform = `translate(${dx}px, ${dy}px)`;
      void el.offsetWidth; // apply the start position before animating
      el.style.transition = `transform ${SLIDE_MS}ms ease`;
      el.style.transform = "";
    }
  }, [parts]);

  useEffect(() => () => dragRef.current?.ghost?.remove(), []);

  /** Index and key of the chip under the pointer, by layout (ignores slides). */
  function chipAt(clientX: number, clientY: number) {
    const row = rowRef.current;
    if (!row) return null;
    const rowRect = row.getBoundingClientRect();
    const x = clientX - rowRect.left;
    const y = clientY - rowRect.top;
    for (const el of chipElements()) {
      if (
        x >= el.offsetLeft &&
        x < el.offsetLeft + el.offsetWidth &&
        y >= el.offsetTop &&
        y < el.offsetTop + el.offsetHeight
      ) {
        return { index: Number(el.dataset.partIndex), key: el.dataset.partKey ?? "" };
      }
    }
    return null;
  }

  function startGhost(drag: DragState, key: string) {
    const chip = rowRef.current?.querySelector<HTMLElement>(
      `[data-part-key="${key}"]`,
    );
    if (!chip) return;
    const rect = chip.getBoundingClientRect();
    const ghost = chip.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("data-part-key");
    ghost.removeAttribute("data-part-index");
    ghost.setAttribute("aria-hidden", "true");
    ghost.classList.add("file-name-chip-ghost");
    Object.assign(ghost.style, {
      left: `${rect.left}px`,
      top: `${rect.top}px`,
      width: `${rect.width}px`,
      height: `${rect.height}px`,
      transition: "none",
      transform: "",
    });
    document.body.appendChild(ghost);
    drag.ghost = ghost;
  }

  function handlePointerDown(event: ReactPointerEvent<HTMLElement>, index: number) {
    if (event.button !== 0) return;
    if ((event.target as HTMLElement).closest(".file-name-chip-remove")) return;
    dragRef.current = {
      pointerId: event.pointerId,
      index,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
      ghost: null,
      lockKey: null,
    };
  }

  // Move and end events go to the row: it stays in place while chips move,
  // so it keeps the pointer during the drag.
  function handlePointerMove(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
      const distance = Math.hypot(
        event.clientX - drag.startX,
        event.clientY - drag.startY,
      );
      if (distance < DRAG_START_DISTANCE) return;
      drag.moved = true;
      // Captured only once dragging, so a plain tap still clicks the chip.
      try {
        rowRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // The pointer is already gone; the drag still follows its events.
      }
      const key = partKey(parts[drag.index]);
      startGhost(drag, key);
      setDragKey(key);
    }
    if (drag.ghost) {
      drag.ghost.style.transform = `translate(${event.clientX - drag.startX}px, ${event.clientY - drag.startY}px)`;
    }

    const over = chipAt(event.clientX, event.clientY);
    if (over?.key !== drag.lockKey) drag.lockKey = null;
    if (!over || drag.lockKey || over.index === drag.index) return;
    rememberPositions();
    setParts(moveFileNamePart(parts, drag.index, over.index));
    drag.index = over.index;
    drag.lockKey = over.key;
  }

  function handlePointerEnd(event: ReactPointerEvent<HTMLElement>) {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    if (!drag.moved) return;

    skipClickRef.current = true;
    window.setTimeout(() => {
      skipClickRef.current = false;
    }, 0);

    // Let the copy glide into the chip's new spot, then show the chip again.
    const ghost = drag.ghost;
    const row = rowRef.current;
    const target = chipElements().find(
      (el) => el.dataset.partKey === partKey(parts[drag.index]),
    );
    if (!ghost || !row || !target || prefersReducedMotion()) {
      ghost?.remove();
      setDragKey(null);
      return;
    }
    const rowRect = row.getBoundingClientRect();
    const dx = rowRect.left + target.offsetLeft - parseFloat(ghost.style.left);
    const dy = rowRect.top + target.offsetTop - parseFloat(ghost.style.top);
    ghost.style.transition = `transform ${SLIDE_MS}ms ease`;
    ghost.style.transform = `translate(${dx}px, ${dy}px)`;
    window.setTimeout(() => {
      ghost.remove();
      setDragKey(null);
    }, SLIDE_MS);
  }

  function handleToggle(index: number) {
    if (skipClickRef.current) return;
    setParts(
      parts.map((part, i) => (i === index ? { ...part, on: !part.on } : part)),
    );
  }

  function handleNewTextKeyDown(event: ReactKeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const text = newText.trim();
    if (!text) return;
    const id = `text-${Date.now().toString(36)}`;
    setParts([...parts, { kind: "text", id, text, on: true }]);
    setNewText("");
  }

  return (
    <div className="settings-default-row file-name-setting">
      <div className="file-name-setting-head">
        <span className="settings-default-label">
          {t("settings.fileName.label")}
        </span>
        {!isDefault ? (
          <button
            type="button"
            className="file-name-reset"
            onClick={resetParts}
          >
            {t("settings.section.resetButton")}
          </button>
        ) : null}
      </div>

      <div
        className="file-name-chips"
        ref={rowRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
      >
        {parts.map((part, index) => {
          const key = partKey(part);
          const className = `file-name-chip${part.kind === "text" ? " is-text" : ""}${part.on ? " is-on" : ""}${dragKey === key ? " is-dragging" : ""}`;
          const dragProps = {
            "data-part-key": key,
            "data-part-index": index,
            onPointerDown: (event: ReactPointerEvent<HTMLElement>) =>
              handlePointerDown(event, index),
          };
          if (part.kind === "field") {
            return (
              <button
                key={key}
                type="button"
                className={className}
                aria-pressed={part.on}
                onClick={() => handleToggle(index)}
                {...dragProps}
              >
                {t(FIELD_LABEL_KEYS[part.field])}
              </button>
            );
          }
          // Own text: the whole chip toggles and drags, the x removes it.
          return (
            <span key={key} className={className} {...dragProps}>
              <button
                type="button"
                className="file-name-chip-label"
                aria-pressed={part.on}
                onClick={() => handleToggle(index)}
              >
                {part.text}
              </button>
              <button
                type="button"
                className="file-name-chip-remove"
                aria-label={t("settings.fileName.removeText")}
                title={t("settings.fileName.removeText")}
                onClick={() => {
                  rememberPositions();
                  setParts(parts.filter((_, i) => i !== index));
                }}
              >
                <CloseIcon aria-hidden="true" />
              </button>
            </span>
          );
        })}
        {textCount < MAX_FILE_NAME_TEXT_PARTS ? (
          <label className="file-name-chip file-name-chip-new">
            <input
              type="text"
              value={newText}
              size={Math.max(newText.length, 6)}
              maxLength={MAX_FILE_NAME_TEXT_LENGTH}
              placeholder={t("settings.fileName.addText")}
              aria-label={t("settings.fileName.addText")}
              enterKeyHint="done"
              onChange={(event) => setNewText(event.target.value)}
              onKeyDown={handleNewTextKeyDown}
            />
            <AddIcon aria-hidden="true" />
          </label>
        ) : null}
      </div>

      <span className="file-name-preview" dir="auto">
        {preview}
      </span>
      <span className="settings-toggle-hint">{t("settings.fileName.hint")}</span>
    </div>
  );
}
