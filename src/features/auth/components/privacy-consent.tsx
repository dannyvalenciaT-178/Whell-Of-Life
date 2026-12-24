import { t } from "@/i18n";

export function PrivacyConsent() {
  return (
    <label className="flex items-start gap-3 text-sm">
      <input
        type="checkbox"
        name="privacy"
        required
        className="mt-0.5 size-5 shrink-0 accent-ink"
      />
      <span>
        {t.account.signUp.consent}{" "}
        <a
          href="/privacidad"
          target="_blank"
          rel="noopener"
          className="font-medium underline underline-offset-4"
        >
          {t.account.signUp.consentLink}
          <span className="sr-only"> {t.account.signUp.consentNewTab}</span>
        </a>
        .
      </span>
    </label>
  );
}
