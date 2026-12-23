import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import { t } from "@/i18n";

export default function NotFound() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-20 text-center sm:px-6">
      <h1 className="text-3xl font-semibold">{t.notFound.title}</h1>
      <p className="mt-2 text-muted">{t.notFound.body}</p>
      <Link href="/" className={buttonClass("primary", "mt-6")}>
        {t.notFound.back}
      </Link>
    </div>
  );
}
