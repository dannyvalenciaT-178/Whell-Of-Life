"use client";

import { useState } from "react";
import { t } from "@/i18n";
import { Button } from "./button";
import { Field } from "./field";

type ShareLinkProps = { link: string; label: string; shareText: string };

export function ShareLink({ link, label, shareText }: ShareLinkProps) {
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  async function onShare() {
    await navigator.share({ text: shareText, url: link }).catch(() => undefined);
  }

  async function onCopy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedLink(link);
    } catch {
      setCopiedLink(null);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <Field
        label={label}
        value={link}
        readOnly
        onFocus={(event) => event.currentTarget.select()}
        className="min-w-0 grow"
      />
      <Button variant="secondary" onClick={onCopy}>
        {copiedLink === link ? t.shareLink.copied : t.shareLink.copy}
      </Button>
      {"share" in navigator && (
        <Button variant="secondary" onClick={onShare}>
          {t.shareLink.share}
        </Button>
      )}
    </div>
  );
}
