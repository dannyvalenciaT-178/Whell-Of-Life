import { useId, type ComponentProps } from "react";

type SelectFieldProps = Omit<ComponentProps<"select">, "id"> & {
  label: string;
  options: ReadonlyArray<{ value: string; label: string }>;
};

export function SelectField({ label, options, ...props }: SelectFieldProps) {
  const id = useId();
  return (
    <div className="flex min-w-0 grow flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <select
        id={id}
        className="min-h-11 rounded-xl border border-control bg-surface px-3 text-base"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
