import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { FormCard, PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { getAccount } from "@/features/auth/account";
import { SignInForm } from "@/features/auth/components/sign-in-form";
import { parseToken } from "@/features/auth/invitation-token";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.signIn.metaTitle };

type Props = PageProps<"/ingresar">;

export default function SignInPage({ searchParams }: Props) {
  return (
    <PageShell title={t.account.signIn.title}>
      <SignIn searchParams={searchParams} />
    </PageShell>
  );
}

async function SignIn({ searchParams }: Pick<Props, "searchParams">) {
  const { invitacion, aviso } = await searchParams;
  const token = parseToken(invitacion);
  const next = token ? `/invitacion/${token}` : "/ruedas";
  if (await getAccount()) redirect(next);

  return (
    <FormCard
      footer={
        <>
          <p>
            <TextLink href="/recuperar">{t.account.signIn.forgot}</TextLink>
          </p>
          <p className="flex flex-wrap items-center gap-x-2">
            {t.account.signIn.noAccount}
            <TextLink href={token ? `/registro?invitacion=${token}` : "/registro"}>
              {t.account.signIn.signUp}
            </TextLink>
          </p>
        </>
      }
    >
      {aviso === "enlace" && (
        <Notice tone="error" className="mb-5">
          {t.account.signIn.badLink}
        </Notice>
      )}
      {aviso === "contrasena" && (
        <Notice tone="success" className="mb-5">
          {t.account.signIn.passwordChanged}
        </Notice>
      )}
      <SignInForm callbackURL={next} />
    </FormCard>
  );
}
