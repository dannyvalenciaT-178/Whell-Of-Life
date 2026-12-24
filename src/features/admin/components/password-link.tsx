"use client";

import { useState } from "react";
import { ActionButton } from "@/components/ui/action-button";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ShareLink } from "@/components/ui/share-link";
import { t } from "@/i18n";
import { createPasswordLink } from "../actions";

export function PasswordLink({ userId, person }: { userId: string; person: string }) {
  const [link, setLink] = useState<string | null>(null);
  const text = t.admin.passwordLink;
  const onClose = () => setLink(null);

  return (
    <>
      <ActionButton
        label={text.action}
        accessibleLabel={t.admin.actionFor(text.action, person)}
        action={async () => {
          const result = await createPasswordLink(userId);
          if (!result.ok) return result;
          setLink(result.data);
          return { ok: true, data: undefined };
        }}
      />
      <Dialog
        open={link !== null}
        onClose={onClose}
        title={text.title(person)}
        actions={<Button onClick={onClose}>{text.close}</Button>}
      >
        <p>{text.body}</p>
        {link && <ShareLink link={link} label={text.label} shareText={text.shareText} />}
      </Dialog>
    </>
  );
}
