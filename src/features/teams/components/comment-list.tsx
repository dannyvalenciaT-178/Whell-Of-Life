import { AREAS } from "@/features/wheel/areas";
import { t } from "@/i18n";
import { formatDate } from "@/i18n/dates";
import type { Comment } from "../types";
import { DeleteComment } from "./delete-comment";

type CommentListProps = { comments: readonly Comment[]; showArea?: boolean };

export function CommentList({ comments, showArea = false }: CommentListProps) {
  return (
    <ul className="flex flex-col gap-3">
      {comments.map((comment) => {
        const date = formatDate(comment.createdAt);
        const area = AREAS.find(({ id }) => id === comment.areaId);
        return (
          <li key={comment.id} className="rounded-xl bg-canvas p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="min-w-0 text-sm text-muted wrap-anywhere">
                <span className="font-medium text-ink">{comment.author}</span>
                {" · "}
                {date}
                {showArea && area && ` · ${t.comments.onWheel(area.name)}`}
              </p>
              {comment.isMine && <DeleteComment id={comment.id} date={date} />}
            </div>
            <p className="mt-1 whitespace-pre-line wrap-anywhere">{comment.body}</p>
          </li>
        );
      })}
    </ul>
  );
}
