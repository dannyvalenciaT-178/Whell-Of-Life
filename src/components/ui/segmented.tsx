"use client";

import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type SegmentedProps<T extends string> = {
  legend: string;
  hideLegend?: boolean;
  value: T;
  options: ReadonlyArray<{ value: T; label: ReactNode }>;
  onChange: (value: T) => void;
  className?: string;
};

export function Segmented<T extends string>({
  legend,
  hideLegend,
  value,
  options,
  onChange,
  className,
}: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className={hideLegend ? "sr-only" : "mb-1.5 text-sm font-medium"}>{legend}</legend>
      <div className="flex rounded-full bg-sunken p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className={cn(
              "relative flex min-h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full px-1 text-sm font-medium whitespace-nowrap sm:gap-2 sm:px-3",
              "has-focus-visible:outline-3 has-focus-visible:outline-focus",
              value === option.value ? "bg-surface text-ink shadow-sm" : "text-muted hover:text-ink",
            )}
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
              className="absolute inset-0 cursor-pointer appearance-none rounded-full outline-none"
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
