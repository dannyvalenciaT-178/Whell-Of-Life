import { connection } from "next/server";
import { Suspense } from "react";
import { serverEnv } from "@/lib/env";

type ContactProps = { text: string; fallback: string };

export function Contact({ text, fallback }: ContactProps) {
  return (
    <Suspense fallback={<p>{fallback}</p>}>
      <ContactLine text={text} fallback={fallback} />
    </Suspense>
  );
}

async function ContactLine({ text, fallback }: ContactProps) {
  await connection();
  const { CONTACT_EMAIL } = serverEnv();
  if (!CONTACT_EMAIL) return <p>{fallback}</p>;
  return (
    <p>
      {text}{" "}
      <a
        href={`mailto:${CONTACT_EMAIL}`}
        className="font-medium underline underline-offset-4 wrap-anywhere"
      >
        {CONTACT_EMAIL}
      </a>
    </p>
  );
}
