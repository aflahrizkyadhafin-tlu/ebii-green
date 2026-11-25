"use client";

import { Check, ChevronDown } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

export type DashboardSelectOption = {
  value: string;
  label: string;
  disabled?: boolean;
};

type DashboardSelectProps = {
  options: DashboardSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  prefix?: ReactNode;
  variant?: "default" | "blue";
  align?: "left" | "right";
  className?: string;
  triggerClassName?: string;
  menuClassName?: string;
  placeholder?: string;
  dataTestId?: string;
};

function nextEnabledIndex(
  options: DashboardSelectOption[],
  start: number,
  direction: 1 | -1,
): number {
  if (options.length === 0) return -1;
  let index = start;
  for (let step = 0; step < options.length; step += 1) {
    index = (index + direction + options.length) % options.length;
    if (!options[index]?.disabled) return index;
  }
  return -1;
}

export default function DashboardSelect({
  options,
  value,
  defaultValue,
  onChange,
  name,
  required,
  disabled = false,
  ariaLabel,
  prefix,
  variant = "default",
  align = "left",
  className = "",
  triggerClassName = "",
  menuClassName = "",
  placeholder = "",
  dataTestId,
}: DashboardSelectProps) {
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState(
    () => defaultValue ?? options[0]?.value ?? "",
  );
  const currentValue = isControlled ? value : internalValue;

  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxId = useId();

  const selectedIndex = options.findIndex((item) => item.value === currentValue);
  const fallbackOption = !isControlled ? options[0] : undefined;
  const selectedOption =
    selectedIndex >= 0 ? options[selectedIndex] : fallbackOption;
  const resolvedValue = selectedOption?.value ?? currentValue;
  const isDisabled = disabled || options.length === 0;

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form) return;
    const handleReset = () => {
      if (!isControlled) {
        setInternalValue(defaultValue ?? options[0]?.value ?? "");
      }
      setOpen(false);
    };
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, [isControlled, defaultValue, options]);

  useEffect(() => {
    if (!open) return;
    function handleOutsideClick(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [open]);

  function openMenu() {
    if (isDisabled) return;
    if (triggerRef.current && typeof window !== "undefined") {
      const triggerRect = triggerRef.current.getBoundingClientRect();
      const dialogRect = triggerRef.current
        .closest("dialog")
        ?.getBoundingClientRect();
      const topBound = dialogRect ? dialogRect.top : 0;
      const bottomBound = dialogRect
        ? dialogRect.bottom
        : window.innerHeight;
      const spaceBelow = bottomBound - triggerRect.bottom;
      const spaceAbove = triggerRect.top - topBound;
      setOpenUp(spaceBelow < 220 && spaceAbove > spaceBelow);
    } else {
      setOpenUp(false);
    }
    const initialIndex =
      selectedIndex >= 0 && !options[selectedIndex]?.disabled
        ? selectedIndex
        : nextEnabledIndex(options, -1, 1);
    setHighlightedIndex(initialIndex);
    setOpen(true);
  }

  function handleSelect(nextValue: string) {
    const target = options.find((item) => item.value === nextValue);
    if (!target || target.disabled) return;
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onChange?.(nextValue);
    setOpen(false);
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (isDisabled) return;
    if (event.key === "Escape") {
      if (open) {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
      return;
    }
    if (event.key === "Tab") {
      setOpen(false);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          nextEnabledIndex(options, prev < 0 ? -1 : prev, 1),
        );
      }
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else {
        setHighlightedIndex((prev) =>
          nextEnabledIndex(options, prev < 0 ? 0 : prev, -1),
        );
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (!open) {
        openMenu();
      } else if (
        highlightedIndex >= 0 &&
        options[highlightedIndex] &&
        !options[highlightedIndex].disabled
      ) {
        handleSelect(options[highlightedIndex].value);
      }
    }
  }

  return (
    <div
      ref={rootRef}
      onKeyDown={handleKeyDown}
      data-testid={dataTestId}
      className={`dashboard-select ${variant === "blue" ? "dashboard-select--blue" : ""} ${open ? "is-open" : ""} ${className}`.trim()}
    >
      <select
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        name={name}
        disabled={disabled}
        value={resolvedValue}
        onChange={(event) => {
          const nextValue = event.target.value;
          if (!isControlled) setInternalValue(nextValue);
          onChange?.(nextValue);
        }}
      >
        {options.map((option) => (
          <option
            key={option.value}
            value={option.value}
            disabled={option.disabled}
          >
            {option.label}
          </option>
        ))}
      </select>

      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        aria-required={required ? true : undefined}
        disabled={isDisabled}
        onClick={() => {
          if (open) {
            setOpen(false);
          } else {
            openMenu();
          }
        }}
        className={`dashboard-select-trigger ${triggerClassName}`.trim()}
      >
        {prefix ? <span className="dashboard-select-prefix">{prefix}</span> : null}
        <span className="dashboard-select-value">
          {selectedOption?.label ?? placeholder}
        </span>
        <ChevronDown className="dashboard-select-chevron" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={listboxId}
          role="listbox"
          aria-label={ariaLabel}
          className={`dashboard-select-menu ${align === "right" ? "dashboard-select-menu--right" : ""} ${openUp ? "dashboard-select-menu--up" : ""} ${menuClassName}`.trim()}
        >
          {options.map((option, index) => {
            const isSelected = option.value === resolvedValue;
            const isHighlighted = index === highlightedIndex;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                disabled={option.disabled}
                onMouseEnter={() => setHighlightedIndex(index)}
                onClick={() => handleSelect(option.value)}
                className={`dashboard-select-option ${isSelected ? "is-selected" : ""} ${isHighlighted ? "is-highlighted" : ""}`.trim()}
              >
                <span className="truncate">{option.label}</span>
                {isSelected ? (
                  <Check className="dashboard-select-check" aria-hidden="true" />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
