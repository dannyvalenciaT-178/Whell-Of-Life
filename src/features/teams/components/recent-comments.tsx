import { Card } from "@/components/ui/card";
import { TextLink } from "@/components/ui/text-link";
import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import { listRecentComments } from "../queries";

export async function RecentComments({ userId }: { userId: string }) {
  const comments = await listRecentComments(userId);
  if (comments.length === 0) return null;
  return (
    <Card>
      <h2 className="text-xl font-semibold">{t.comments.recent}</h2>
      <ul className="mt-2 divide-y divide-line">
        {comments.map((comment) => {
          const area = AREAS.find(({ id }) => id === comment.areaId)?.name ?? "";
          const target = comment.wheelId ? t.comments.onWheel(area) : t.comments.onPlan(area);
          const href = comment.wheelId ? `/ruedas/${comment.wheelId}` : `/plan/${comment.areaId}`;
          return (
            <li key={comment.id} className="flex items-start justify-between gap-4 py-3 last:pb-0">
              <div className="min-w-0">
                <p className="text-sm text-muted">
                  {[comment.author, formatDate(comment.createdAt), target].join(" · ")}
                </p>
                <p className="line-clamp-2 wrap-anywhere">{comment.body}</p>
              </div>
              <TextLink href={href} aria-label={t.comments.seeLabel(target)} className="text-sm">
                {t.comments.see}
              </TextLink>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
