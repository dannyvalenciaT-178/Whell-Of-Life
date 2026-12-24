import type { Metadata } from "next";
import { Contact } from "@/components/contact";
import { TextLink } from "@/components/ui/text-link";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.privacy.title };

export default function PrivacyPage() {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-3xl font-semibold tracking-tight">{t.privacy.title}</h1>
      <p className="mt-2 text-muted">{t.privacy.lead}</p>
      {t.privacy.sections.map(({ title, items }) => (
        <section key={title} className="mt-8">
          <h2 className="text-xl font-semibold">{title}</h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      <section className="mt-8">
        <h2 className="text-xl font-semibold">{t.privacy.contactTitle}</h2>
        <div className="mt-3">
          <Contact text={t.privacy.contact} fallback={t.privacy.contactFallback} />
        </div>
      </section>
      <p className="mt-8 text-sm text-muted">{t.privacy.updated}</p>
      <TextLink href="/">{t.notFound.back}</TextLink>
    </div>
  );
}
