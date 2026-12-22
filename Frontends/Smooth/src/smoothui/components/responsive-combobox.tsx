"use client";

import { cn } from "../cn";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxLabel,
  ComboboxList,
  ComboboxTrigger,
} from "@ui-sdk/react/combobox";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";

export interface ResponsiveComboboxProps {
  className?: string;
  defaultValue?: string;
  label: string;
  name?: string;
  onValueChange?: (value: string | null) => void;
  options: readonly {
    disabled?: boolean;
    label: string;
    value: string;
  }[];
  placeholder?: string;
  presentation?: "auto" | "popover" | "sheet";
  required?: boolean;
  value?: string | null;
}

export default function ResponsiveCombobox({
  className,
  defaultValue,
  label,
  name,
  onValueChange,
  options,
  placeholder = "Search options…",
  presentation = "auto",
  required,
  value,
}: ResponsiveComboboxProps) {
  return (
    <div className={cn("min-w-0", className)}>
      <Combobox
        defaultValue={defaultValue}
        itemToLabel={(optionValue) =>
          options.find((option) => option.value === optionValue)?.label ??
          optionValue
        }
        name={name}
        onValueChange={onValueChange}
        presentation={presentation}
        required={required}
        value={value}
      >
        <ComboboxLabel className="mb-2 block text-muted-foreground text-xs">
          {label}
        </ComboboxLabel>
        <div className="flex items-center rounded-xl border border-input bg-card has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-ring">
          <ComboboxInput
            className="h-11 w-full min-w-0 flex-1 rounded-l-xl bg-transparent px-3 px-4 text-base text-foreground outline-none placeholder:text-muted-foreground md:text-sm"
            placeholder={placeholder}
          />
          <ComboboxTrigger
            aria-label={`Show options for ${label}`}
            className="state-transition focus-ring ml-auto grid h-11 w-10 shrink-0 place-items-center rounded-r-xl text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-inset"
          >
            <ChevronsUpDownIcon aria-hidden="true" className="size-4" />
          </ComboboxTrigger>
        </div>
        <ComboboxContent
          className={cn(
            "group/sheet focus-ring m-0 w-[calc(var(--anchor-width)+2.625rem)] max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl bg-popover p-1.5 font-sans text-popover-foreground text-sm shadow-panel outline-none [--list-height:calc(var(--available-height,18rem)-0.875rem)] focus-visible:ring-inset",
            "data-[presentation=sheet]:flex data-[presentation=sheet]:h-auto data-[presentation=sheet]:max-h-[min(22rem,calc(var(--visual-viewport-height,100dvh)/2))] data-[presentation=sheet]:w-full data-[presentation=sheet]:max-w-none data-[presentation=sheet]:flex-col data-[presentation=sheet]:rounded-t-3xl data-[presentation=sheet]:rounded-b-none data-[presentation=sheet]:p-3 data-[presentation=sheet]:pb-8 data-[presentation=sheet]:ring-0 data-[presentation=sheet]:[&_input]:mb-2 data-[presentation=sheet]:[&_input]:shrink-0 data-[presentation=sheet]:[&_input]:rounded-xl data-[presentation=sheet]:[&_input]:bg-muted",
            "motion-safe:data-[presentation=popover]:transition-[opacity,translate] motion-safe:data-[presentation=popover]:duration-[var(--combobox-enter,200ms)] motion-safe:data-[presentation=popover]:[transition-timing-function:cubic-bezier(.23,1,.32,1)]",
            "motion-safe:data-[presentation=popover]:data-ending-style:translate-y-1 motion-safe:data-[presentation=popover]:data-starting-style:translate-y-1 motion-safe:data-[presentation=popover]:data-ending-style:opacity-0 motion-safe:data-[presentation=popover]:data-starting-style:opacity-0 motion-safe:data-[presentation=popover]:data-ending-style:duration-[var(--combobox-exit,140ms)]",
          )}
          collisionPadding={12}
          sideOffset={6}
        >
          <ComboboxEmpty className="px-3 py-4 text-muted-foreground text-sm empty:hidden">
            No options found.
          </ComboboxEmpty>
          <ComboboxList className="max-h-[min(16rem,var(--list-height,16rem))] overflow-y-auto overscroll-contain group-data-[presentation=sheet]/sheet:max-h-none group-data-[presentation=sheet]/sheet:min-h-0 group-data-[presentation=sheet]/sheet:flex-1">
            {options.map((option) => (
              <ComboboxItem
                className="flex min-h-10 items-center justify-between gap-3 rounded-md px-2.5 text-sm data-highlighted:bg-muted data-highlighted:text-foreground data-disabled:opacity-50"
                disabled={option.disabled}
                key={option.value}
                label={option.label}
                value={option.value}
              >
                {option.label}
                <ComboboxItemIndicator>
                  <CheckIcon aria-hidden="true" className="size-4" />
                </ComboboxItemIndicator>
              </ComboboxItem>
            ))}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}
