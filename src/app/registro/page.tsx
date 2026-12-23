import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Notice } from "@/components/ui/notice";
import { FormCard, PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { getAccount } from "@/features/auth/account";
import { SignUpForm } from "@/features/auth/components/sign-up-form";
import { parseToken } from "@/features/auth/invitation-token";
import { t } from "@/i18n";

export const metadata: Metadata = { title: t.account.signUp.metaTitle };

type Props = PageProps<"/registro">;

export default function SignUpPage({ searchParams }: Props) {
  return (
    <PageShell title={t.account.signUp.title}>
      <SignUp searchParams={searchParams} />
    </PageShell>
  );
}

async function SignUp({ searchParams }: Pick<Props, "searchParams">) {
  const { invitacion, rueda } = await searchParams;
  const token = parseToken(invitacion);
  const next = token ? `/invitacion/${token}` : "/ruedas";
  if (await getAccount()) redirect(next);

  return (
    <FormCard
      footer={
        <p className="flex flex-wrap items-center gap-x-2">
          {t.account.signUp.haveAccount}
          <TextLink href={token ? `/ingresar?invitacion=${token}` : "/ingresar"}>
            {t.account.signUp.signIn}
          </TextLink>
        </p>
      }
    >
      <div className="mb-5 flex flex-col gap-2">
        <Notice>{token ? t.account.signUp.leadInvited : t.account.signUp.lead}</Notice>
        {rueda && <Notice>{t.account.signUp.leadWheel}</Notice>}
      </div>
      <SignUpForm callbackURL={next} />
    </FormCard>
  );
}
