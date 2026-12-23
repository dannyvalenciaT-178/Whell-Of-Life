import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { t } from "@/i18n";

type FormActionsProps = {
  error: string | null;
  pending: boolean;
  submitLabel?: string;
  onCancel: () => void;
};

export function FormActions({
  error,
  pending,
  submitLabel = t.plan.save,
  onCancel,
}: FormActionsProps) {
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={pending}>
          {submitLabel}
        </Button>
        <Button variant="ghost" onClick={onCancel}>
          {t.plan.cancel}
        </Button>
      </div>
    </>
  );
}
