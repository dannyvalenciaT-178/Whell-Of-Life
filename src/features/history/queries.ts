import "server-only";
import { and, desc, eq, inArray, lt, or } from "drizzle-orm";
import { withUser, type Transaction } from "@/db/client";
import { wheels, wheelScores } from "@/db/schema";
import type { WheelScores } from "@/features/wheel/types";
import type { SavedWheel, DatedWheel } from "./types";

export const HISTORY_PAGE_SIZE = 12;
export const EVOLUTION_LIMIT = 60;
const DATES_LIMIT = 100;

export type HistoryCursor = { takenAt: Date; id: string };

const savedBy = (userId: string) => and(eq(wheels.userId, userId), eq(wheels.status, "saved"));

const wheelColumns = { id: wheels.id, takenAt: wheels.takenAt, visibility: wheels.visibility };

const olderThan = ({ takenAt, id }: HistoryCursor) =>
  or(lt(wheels.takenAt, takenAt), and(eq(wheels.takenAt, takenAt), lt(wheels.id, id)));

async function readScores(tx: Transaction, ids: string[]): Promise<Map<string, WheelScores>> {
  const byWheel = new Map<string, Record<string, WheelScores[string]>>(ids.map((id) => [id, {}]));
  if (ids.length === 0) return byWheel;
  const rows = await tx
    .select({
      wheelId: wheelScores.wheelId,
      areaId: wheelScores.areaId,
      current: wheelScores.current,
      desired: wheelScores.desired,
      goal: wheelScores.goal,
    })
    .from(wheelScores)
    .where(inArray(wheelScores.wheelId, ids));
  for (const { wheelId, areaId, ...scores } of rows) byWheel.get(wheelId)![areaId] = scores;
  return byWheel;
}

type ListOptions = { limit: number; cursor?: HistoryCursor | null; onlyShared?: boolean };

export async function readWheels(
  tx: Transaction,
  ownerId: string,
  { limit, cursor, onlyShared = false }: ListOptions,
): Promise<SavedWheel[]> {
  const rows = await tx
    .select(wheelColumns)
    .from(wheels)
    .where(
      and(
        savedBy(ownerId),
        cursor ? olderThan(cursor) : undefined,
        onlyShared ? eq(wheels.visibility, "team") : undefined,
      ),
    )
    .orderBy(desc(wheels.takenAt), desc(wheels.id))
    .limit(limit);
  const scores = await readScores(
    tx,
    rows.map((row) => row.id),
  );
  return rows.map(({ id, takenAt, visibility }) => ({
    id,
    takenAt: takenAt!,
    scores: scores.get(id)!,
    shared: visibility === "team",
  }));
}

export async function readWheelWithPrevious(
  tx: Transaction,
  ownerId: string,
  id: string,
  onlyShared = false,
) {
  const [row] = await tx
    .select(wheelColumns)
    .from(wheels)
    .where(
      and(
        savedBy(ownerId),
        eq(wheels.id, id),
        onlyShared ? eq(wheels.visibility, "team") : undefined,
      ),
    );
  if (!row) return null;
  const cursor = { id: row.id, takenAt: row.takenAt! };
  const scores = await readScores(tx, [row.id]);
  const [previous] = await readWheels(tx, ownerId, { limit: 1, cursor, onlyShared });
  const wheel: SavedWheel = {
    ...cursor,
    scores: scores.get(row.id)!,
    shared: row.visibility === "team",
  };
  return { wheel, previous: previous ?? null };
}

export function listWheels(userId: string, options: ListOptions): Promise<SavedWheel[]> {
  return withUser(userId, (tx) => readWheels(tx, userId, options));
}

export async function listWheelsPage(userId: string, cursor: HistoryCursor | null) {
  const found = await listWheels(userId, { limit: HISTORY_PAGE_SIZE + 1, cursor });
  const page = found.slice(0, HISTORY_PAGE_SIZE);
  return { wheels: page, next: found.length > HISTORY_PAGE_SIZE ? page[page.length - 1] : null };
}

export async function getWheels(userId: string, ids: string[]): Promise<DatedWheel[]> {
  return withUser(userId, async (tx) => {
    const rows = await tx
      .select({ id: wheels.id, takenAt: wheels.takenAt })
      .from(wheels)
      .where(and(savedBy(userId), inArray(wheels.id, ids)));
    const scores = await readScores(
      tx,
      rows.map((row) => row.id),
    );
    return rows.map((row) => ({
      id: row.id,
      takenAt: row.takenAt!,
      scores: scores.get(row.id)!,
    }));
  });
}

export async function getWheelWithPrevious(userId: string, id: string) {
  return withUser(userId, (tx) => readWheelWithPrevious(tx, userId, id));
}

export async function listWheelDates(userId: string): Promise<HistoryCursor[]> {
  const rows = await withUser(userId, (tx) =>
    tx
      .select({ id: wheels.id, takenAt: wheels.takenAt })
      .from(wheels)
      .where(savedBy(userId))
      .orderBy(desc(wheels.takenAt), desc(wheels.id))
      .limit(DATES_LIMIT),
  );
  return rows.map((row) => ({ id: row.id, takenAt: row.takenAt! }));
}

export async function getDraft(userId: string) {
  return withUser(userId, async (tx) => {
    const [draft] = await tx
      .select({ id: wheels.id, updatedAt: wheels.clientUpdatedAt })
      .from(wheels)
      .where(and(eq(wheels.userId, userId), eq(wheels.status, "draft")));
    if (!draft) return null;
    const scores = await readScores(tx, [draft.id]);
    return { scores: scores.get(draft.id)!, updatedAt: draft.updatedAt.getTime() };
  });
}

export async function getLastSavedChange(userId: string): Promise<number> {
  const [row] = await withUser(userId, (tx) =>
    tx
      .select({ at: wheels.clientUpdatedAt })
      .from(wheels)
      .where(savedBy(userId))
      .orderBy(desc(wheels.clientUpdatedAt))
      .limit(1),
  );
  return row?.at.getTime() ?? 0;
}
