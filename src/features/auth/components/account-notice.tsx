import { Notice } from "@/components/ui/notice";
import type { Status } from "@/db/schema";
import { t } from "@/i18n";

export function AccountNotice({ status }: { status: Status }) {
  if (status === "active") return null;
  const { title, body } = t.account.page.status[status];
  return (
    <Notice tone={status === "pending" ? "info" : "error"} title={title}>
      {body}
    </Notice>
  );
}
