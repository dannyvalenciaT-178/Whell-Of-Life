import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { PageShell } from "@/components/ui/page";
import { TextLink } from "@/components/ui/text-link";
import { requireUsableAccount } from "@/features/auth/account";
import { compareWheels } from "@/features/history/changes";
import { ChangesTable } from "@/features/history/components/changes-table";
import { WheelActions } from "@/features/history/components/wheel-actions";
import { getWheelWithPrevious } from "@/features/history/queries";
import { RememberWheel } from "@/features/offline/components/remember-wheel";
import { CommentList } from "@/features/teams/components/comment-list";
import { Sharing } from "@/features/teams/components/sharing";
import { getAudience, listComments } from "@/features/teams/queries";
import { AREAS } from "@/features/wheel/areas";
import { ReadingPanel } from "@/features/wheel/components/reading-panel";
import { WheelSummary } from "@/features/wheel/components/wheel-summary";
import { readWheel } from "@/features/wheel/reading";
import { t } from "@/i18n";
import { formatDate, formatMoment } from "@/i18n/dates";

export const metadata: Metadata = { title: t.history.detail.title };

type Props = PageProps<"/ruedas/[id]">;

export default function WheelDetailPage({ params }: Props) {
  return (
    <PageShell title={t.history.detail.title} wide>
      <WheelDetail params={params} />
    </PageShell>
  );
}

async function WheelDetail({ params }: Pick<Props, "params">) {
  const { id } = await params;
  const account = await requireUsableAccount();
  const found = z.uuid().safeParse(id).success
    ? await getWheelWithPrevious(account.id, id)
    : null;
  if (!found) notFound();
  const { wheel, previous } = found;
  const isActive = account.status === "active";
  const [audience, comments] = isActive
    ? await Promise.all([getAudience(account.id), listComments(account.id, { wheelId: id })])
    : [null, []];

  return (
    <div className="flex flex-col gap-6">
      <RememberWheel
        userId={account.id}
        wheel={{ takenAt: wheel.takenAt.getTime(), scores: wheel.scores }}
        onlyIfNewer
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold">{formatMoment(wheel.takenAt)}</p>
        <TextLink href="/ruedas">{t.nav.wheels}</TextLink>
      </div>
      <Card className="flex flex-col gap-6">
        <WheelSummary
          scores={wheel.scores}
          label={t.history.wheelOf(formatDate(wheel.takenAt))}
          idPrefix="detalle"
        />
        {isActive && (
          <>
            <Sharing kind="wheel" id={wheel.id} shared={wheel.shared} audience={audience} />
            <WheelActions id={wheel.id} scores={wheel.scores} takenAt={wheel.takenAt} />
          </>
        )}
      </Card>
      {comments.length > 0 && (
        <Card>
          <h2 className="mb-4 text-xl font-semibold">{t.comments.ofCoach}</h2>
          <CommentList comments={comments} showArea />
        </Card>
      )}
      <Card>
        <ReadingPanel reading={readWheel(AREAS, wheel.scores)} total={AREAS.length} />
      </Card>
      {previous && (
        <Card>
          <h2 className="text-xl font-semibold">{t.history.detail.changesTitle}</h2>
          <p className="mt-1 mb-4 text-sm text-muted">
            {t.history.detail.changesSince(formatDate(previous.takenAt))}
          </p>
          <ChangesTable
            changes={compareWheels(AREAS, previous.scores, wheel.scores)}
            beforeLabel={t.history.compare.before}
            afterLabel={t.history.compare.after}
          />
          <TextLink
            href={`/ruedas/comparar?a=${previous.id}&b=${wheel.id}`}
            className="mt-3 text-sm"
          >
            {t.history.detail.compare}
          </TextLink>
        </Card>
      )}
    </div>
  );
}
