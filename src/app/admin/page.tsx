import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { z } from "zod";
import { buttonClass } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { Tabs } from "@/components/ui/tabs";
import { TextLink } from "@/components/ui/text-link";
import { STATUSES } from "@/db/schema";
import { listAccounts, type Cursor, type ListedAccount } from "@/features/admin/accounts";
import { AccountActions } from "@/features/admin/components/account-actions";
import { AdminSections } from "@/features/admin/components/admin-sections";
import { requireAdmin } from "@/features/auth/account";
import { fullName } from "@/features/auth/person";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";

export const metadata: Metadata = { title: t.admin.metaTitle };

type Props = PageProps<"/admin">;

const query = z.object({
  estado: z.enum(STATUSES).catch("pending"),
  desde: z.iso.datetime().optional().catch(undefined),
  id: z.uuid().optional().catch(undefined),
});

export default function AdminPage({ searchParams }: Props) {
  return (
    <PageShell title={t.admin.title} wide>
      <Accounts searchParams={searchParams} />
    </PageShell>
  );
}

async function Accounts({ searchParams }: Pick<Props, "searchParams">) {
  const admin = await requireAdmin();
  const { estado: status, desde, id } = query.parse(await searchParams);
  const cursor: Cursor | null = desde && id ? { createdAt: new Date(desde), id } : null;
  const { accounts, next } = await listAccounts(admin.id, status, cursor);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSections current="accounts" />
        <Link href="/admin/nueva" className={buttonClass()}>
          {t.admin.create.title}
        </Link>
      </div>
      <Tabs
        label={t.admin.filter}
        tabs={STATUSES.map((value) => ({
          href: value === "pending" ? "/admin" : `/admin?estado=${value}`,
          label: t.admin.statuses[value],
          active: value === status,
        }))}
      />
      <Card>
        {accounts.length === 0 ? (
          <p className="text-muted">{t.admin.empty[status]}</p>
        ) : (
          <ul className="divide-y divide-line">
            {accounts.map((account) => (
              <AccountRow key={account.id} account={account} adminId={admin.id}>
                <AccountActions
                  userId={account.id}
                  person={fullName(account)}
                  status={status}
                  role={account.role}
                />
              </AccountRow>
            ))}
          </ul>
        )}
      </Card>
      <div className="flex gap-6">
        {cursor && (
          <TextLink href={`/admin?estado=${status}`}>{t.admin.first}</TextLink>
        )}
        {next && (
          <TextLink
            href={`/admin?estado=${status}&desde=${next.createdAt.toISOString()}&id=${next.id}`}
          >
            {t.admin.more}
          </TextLink>
        )}
      </div>
    </div>
  );
}

type AccountRowProps = {
  account: ListedAccount;
  adminId: string;
  children: ReactNode;
};

function AccountRow({ account, adminId, children }: AccountRowProps) {
  const isSelf = account.id === adminId;
  const tags = [
    isSelf && t.admin.you,
    account.isAdmin && t.admin.administrator,
    account.role === "coach" && t.admin.coach,
    account.invited && t.admin.invited,
  ].filter(Boolean);

  return (
    <li className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold wrap-anywhere">{fullName(account)}</p>
        <p className="text-sm text-muted wrap-anywhere">{account.email}</p>
        {account.nationalId && (
          <p className="text-sm text-muted">{t.admin.nationalId(account.nationalId)}</p>
        )}
        <p className="text-sm text-muted">
          {[t.admin.requestedOn(formatDate(account.createdAt)), ...tags].join(" · ")}
        </p>
      </div>
      {!isSelf && <div className="flex shrink-0 flex-wrap gap-2">{children}</div>}
    </li>
  );
}
