import { useId, useRef } from "react";

/** A few words, one of them chosen. Radio buttons underneath, so arrow keys work. */
export function Choice<Value extends string>({
  className = "flex gap-5",
  label,
  onChange,
  options,
  value,
}: {
  className?: string;
  label: string;
  onChange: (value: Value) => void;
  options: readonly { label: string; value: Value }[];
  value: Value | null;
}) {
  const name = useId();
  const pointed = useRef(false);
  return (
    <fieldset className={className} data-slot="choice">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <label
          className="state-transition relative flex h-8 cursor-pointer items-center rounded-sm text-muted-foreground hover:text-foreground has-checked:text-foreground has-focus-visible:ring-2 has-focus-visible:ring-ring"
          key={option.value}
          onPointerDown={() => {
            pointed.current = true;
          }}
        >
          <input
            checked={value === option.value}
            className="peer sr-only"
            name={name}
            onChange={() => onChange(option.value)}
            onClick={() => {
              // Chosen by pointer: let go, so the arrow keys go back to the music.
              if (pointed.current) {
                pointed.current = false;
                requestAnimationFrame(() => (document.activeElement as HTMLElement | null)?.blur());
              }
            }}
            type="radio"
          />
          {option.label}
          <span className="absolute inset-x-0 bottom-0.5 h-px origin-left scale-x-0 bg-foreground transition-transform peer-checked:scale-x-100" />
        </label>
      ))}
    </fieldset>
  );
}
