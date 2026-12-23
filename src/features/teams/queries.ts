import "server-only";
import { and, count, eq, isNull, sql } from "drizzle-orm";
import { cache } from "react";
import { withUser, withVisitor, type Transaction } from "@/db/client";
import { areaPlans, planProgress, wheels, type Role } from "@/db/schema";
import { hashToken } from "@/features/auth/invitation-token";
import { fullName } from "@/features/auth/person";
import { REPEAT_AFTER_DAYS } from "@/features/history/next-step";
import {
  HISTORY_PAGE_SIZE,
  readWheels,
  readWheelWithPrevious,
  type HistoryCursor,
} from "@/features/history/queries";
import { readActivities } from "@/features/plan/queries";
import type { TeamFilters } from "./filters";
import type {
  Alert,
  AreaSummary,
  Comment,
  HeatmapRow,
  RecentComment,
  Team,
  TrendPoint,
} from "./types";

export const HEATMAP_PAGE_SIZE = 25;
export const ALERTS_LIMIT = 8;
const COMMENTS_LIMIT = 50;
const RECENT_COMMENTS = 3;
const RECENT_DAYS = 30;

type CoachNames = Parameters<typeof fullName>[0];

type NamedRow = {
  first_names: string;
  paternal_surname: string | null;
  maternal_surname: string | null;
};

const nameOf = (row: NamedRow) =>
  fullName({
    name: row.first_names,
    paternalSurname: row.paternal_surname,
    maternalSurname: row.maternal_surname,
  });

export const listTeams = cache(async (userId: string): Promise<Team[]> => {
  const { rows } = await withUser(userId, (tx) =>
    tx.execute<{
      id: string;
      name: string;
      description: string | null;
      role: Role;
      archived: boolean;
      people: number | null;
      coaches: CoachNames[];
    }>(sql`select id, name, description, role, archived, people, coaches from app.my_teams()`),
  );
  return rows.map((row) => ({ ...row, coaches: row.coaches.map(fullName) }));
});

export async function getTeam(userId: string, teamId: string): Promise<Team | null> {
  return (await listTeams(userId)).find((team) => team.id === teamId) ?? null;
}

export async function getAudience(userId: string): Promise<string[] | null> {
  const joined = (await listTeams(userId)).filter((team) => team.role === "member");
  return joined.length ? [...new Set(joined.flatMap((team) => team.coaches))] : null;
}

export async function countShared(userId: string) {
  return withUser(userId, async (tx) => {
    const [shared] = await tx
      .select({ total: count() })
      .from(wheels)
      .where(and(eq(wheels.userId, userId), eq(wheels.visibility, "team")));
    const [plans] = await tx
      .select({ total: count() })
      .from(areaPlans)
      .where(and(eq(areaPlans.userId, userId), eq(areaPlans.visibility, "team")));
    return { wheels: shared.total, plans: plans.total };
  });
}

export async function getInvitationTeam(token: string, userId: string | null) {
  const read = (tx: Transaction) =>
    tx.execute<{ id: string; name: string; coaches: CoachNames[]; joined: boolean }>(
      sql`select team_id as id, name, coaches, joined
          from app.invitation_team(${hashToken(token)})`,
    );
  const { rows } = await (userId ? withUser(userId, read) : withVisitor(read));
  return rows.length ? { ...rows[0], coaches: rows[0].coaches.map(fullName) } : null;
}

const summaryColumns = sql`
  area_id as "areaId", average::float8 as average, lowest, highest, people
`;

export async function getTeamPanel(userId: string, teamId: string, filters: TeamFilters) {
  const { from, to, areaId, after } = filters;
  return withUser(userId, async (tx) => {
    const { rows: summary } = await tx.execute<AreaSummary>(
      sql`select ${summaryColumns} from app.team_summary(${teamId}, ${from}, ${to})`,
    );
    const { rows: sharing } = await tx.execute<{ total: number }>(
      sql`select count(*)::integer as total from app.team_wheels(${teamId}, ${from}, ${to})`,
    );
    const { rows: trend } = await tx.execute<TrendPoint>(
      sql`select month, ${summaryColumns} from app.team_trend(${teamId}, ${from}, ${to})
          order by month`,
    );
    const { rows: people } = await tx.execute<
      NamedRow & { user_id: string; taken_at: string | null; scores: Record<string, number> }
    >(sql`
      select * from app.team_heatmap(
        ${teamId}, ${from}, ${to}, ${areaId}, ${after}, ${HEATMAP_PAGE_SIZE + 1}
      )
    `);
    const { rows: alerts } = await tx.execute<
      NamedRow & {
        user_id: string;
        last_wheel_at: string | null;
        is_stale: boolean;
        overdue: number;
        total: number;
      }
    >(sql`select * from app.team_alerts(${teamId}, ${REPEAT_AFTER_DAYS}, ${ALERTS_LIMIT})`);

    const heatmap = people.slice(0, HEATMAP_PAGE_SIZE).map(
      (row): HeatmapRow => ({
        userId: row.user_id,
        name: nameOf(row),
        takenAt: row.taken_at ? new Date(row.taken_at) : null,
        scores: row.scores,
      }),
    );
    return {
      summary,
      sharing: sharing[0].total,
      trend,
      heatmap,
      next: people.length > HEATMAP_PAGE_SIZE ? heatmap[heatmap.length - 1].userId : null,
      alerts: alerts.map(
        (row): Alert => ({
          userId: row.user_id,
          name: nameOf(row),
          lastWheelAt: row.last_wheel_at ? new Date(row.last_wheel_at) : null,
          isStale: row.is_stale,
          overdue: row.overdue,
        }),
      ),
      alertsTotal: alerts[0]?.total ?? 0,
    };
  });
}

type CommentRow = NamedRow & {
  id: string;
  mine: boolean;
  area_id: string;
  body: string;
  created_at: string;
  wheel_id: string | null;
};

const toComment = (row: CommentRow): Comment => ({
  id: row.id,
  author: nameOf(row),
  isMine: row.mine,
  areaId: row.area_id,
  body: row.body,
  createdAt: new Date(row.created_at),
});

const commentRows = sql`
  select c.id, c.author_id = app.current_user_id() as mine, coalesce(c.area_id, p.area_id) as area_id,
    c.body, c.created_at, c.wheel_id, a.first_names, a.paternal_surname, a.maternal_surname
  from app.comments c
  left join app.area_plans p on p.id = c.area_plan_id
  left join app.wheels w on w.id = c.wheel_id
  cross join lateral app.comment_author(c.id) a
`;

async function readComments(tx: Transaction, target: { wheelId: string } | { planId: string }) {
  const { rows } = await tx.execute<CommentRow>(sql`
    ${commentRows}
    where ${"wheelId" in target ? sql`c.wheel_id = ${target.wheelId}` : sql`c.area_plan_id = ${target.planId}`}
    order by c.created_at desc, c.id
    limit ${COMMENTS_LIMIT}
  `);
  return rows.map(toComment);
}

export async function listComments(
  userId: string,
  target: { wheelId: string } | { planId: string },
): Promise<Comment[]> {
  return withUser(userId, (tx) => readComments(tx, target));
}

export async function listRecentComments(userId: string): Promise<RecentComment[]> {
  const { rows } = await withUser(userId, (tx) =>
    tx.execute<CommentRow>(sql`
      ${commentRows}
      where coalesce(w.user_id, p.user_id) = ${userId} and p.archived_at is null
        and c.created_at > now() - make_interval(days => ${RECENT_DAYS})
      order by c.created_at desc, c.id
      limit ${RECENT_COMMENTS}
    `),
  );
  return rows.map((row) => ({ ...toComment(row), wheelId: row.wheel_id }));
}

type PersonView = { wheelId: string | null; cursor: HistoryCursor | null };

export async function getTeamPerson(
  coachId: string,
  teamId: string,
  personId: string,
  { wheelId, cursor }: PersonView,
) {
  return withUser(coachId, async (tx) => {
    const { rows } = await tx.execute<NamedRow & { joined_at: string }>(
      sql`select * from app.team_people(${teamId}) where user_id = ${personId}`,
    );
    if (rows.length === 0) return null;

    const found = await readWheels(tx, personId, {
      limit: HISTORY_PAGE_SIZE + 1,
      cursor,
      onlyShared: true,
    });
    const history = found.slice(0, HISTORY_PAGE_SIZE);
    const shownId = wheelId ?? history[0]?.id;
    const shown = shownId ? await readWheelWithPrevious(tx, personId, shownId, true) : null;

    const plans = await tx
      .select({
        id: areaPlans.id,
        areaId: areaPlans.areaId,
        vision: areaPlans.vision,
        note: areaPlans.note,
        percent: planProgress.percent,
      })
      .from(areaPlans)
      .leftJoin(planProgress, eq(planProgress.areaPlanId, areaPlans.id))
      .where(
        and(
          eq(areaPlans.userId, personId),
          eq(areaPlans.visibility, "team"),
          isNull(areaPlans.archivedAt),
        ),
      )
      .orderBy(areaPlans.createdAt);
    const activitiesOf = await readActivities(
      tx,
      plans.map((plan) => plan.id),
    );
    const detailed = [];
    for (const plan of plans) {
      detailed.push({
        ...plan,
        activities: activitiesOf.get(plan.id) ?? [],
        comments: await readComments(tx, { planId: plan.id }),
      });
    }

    return {
      name: nameOf(rows[0]),
      joinedAt: new Date(rows[0].joined_at),
      history,
      next: found.length > HISTORY_PAGE_SIZE ? history[history.length - 1] : null,
      shown: shown && {
        ...shown,
        comments: await readComments(tx, { wheelId: shown.wheel.id }),
      },
      plans: detailed,
    };
  });
}
