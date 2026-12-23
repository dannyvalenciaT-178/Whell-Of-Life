import { useId, type ComponentProps } from "react";

type TextAreaProps = Omit<ComponentProps<"textarea">, "id"> & { label: string };

export function TextArea({ label, rows = 3, ...props }: TextAreaProps) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        className="rounded-xl border border-control bg-surface px-3 py-2.5 text-base"
        {...props}
      />
    </div>
  );
}
