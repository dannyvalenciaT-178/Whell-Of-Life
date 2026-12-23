"use server";

import { and, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";
import { areaPlans, comments, VISIBILITIES, wheels } from "@/db/schema";
import { change } from "@/features/auth/change";
import { AREAS } from "@/features/wheel/areas";
import type { ActionResult } from "@/lib/action-result";
import { TEAM_LIMITS } from "./limits";

const teamFields = {
  name: z.string().trim().min(1).max(TEAM_LIMITS.name),
  description: z
    .string()
    .trim()
    .max(TEAM_LIMITS.description)
    .transform((value) => value || null),
};
const newTeamSchema = z.object(teamFields);
const teamSchema = z.object({ id: z.uuid(), ...teamFields });
const archiveSchema = z.object({ id: z.uuid(), archived: z.boolean() });
const personSchema = z.object({ teamId: z.uuid(), userId: z.uuid() });
const visibilitySchema = z.object({ id: z.uuid(), visibility: z.enum(VISIBILITIES) });

const commentSchema = z.object({
  id: z.uuid(),
  target: z.union([
    z.object({ wheelId: z.uuid(), areaId: z.enum(AREAS.map((area) => area.id)) }),
    z.object({ planId: z.uuid() }),
  ]),
  body: z.string().trim().min(1).max(TEAM_LIMITS.comment),
});

export async function createTeam(input: z.input<typeof newTeamSchema>): Promise<ActionResult> {
  return change(newTeamSchema, input, (tx, { name, description }) =>
    tx.execute(sql`select app.create_team(${name}, ${description})`),
  );
}

export async function updateTeam(input: z.input<typeof teamSchema>): Promise<ActionResult> {
  return change(teamSchema, input, (tx, { id, name, description }) =>
    tx.execute(sql`select app.update_team(${id}, ${name}, ${description})`),
  );
}

export async function setTeamArchived(
  input: z.input<typeof archiveSchema>,
): Promise<ActionResult> {
  return change(archiveSchema, input, (tx, { id, archived }) =>
    tx.execute(sql`select app.set_team_archived(${id}, ${archived})`),
  );
}

export async function leaveTeam(teamId: string): Promise<ActionResult> {
  return change(z.uuid(), teamId, (tx, id, userId) =>
    tx.execute(sql`select app.leave_team(${id}, ${userId})`),
  );
}

export async function removePerson(input: z.input<typeof personSchema>): Promise<ActionResult> {
  return change(personSchema, input, (tx, { teamId, userId }) =>
    tx.execute(sql`select app.leave_team(${teamId}, ${userId})`),
  );
}

export async function setWheelVisibility(
  input: z.input<typeof visibilitySchema>,
): Promise<ActionResult> {
  return change(visibilitySchema, input, (tx, { id, visibility }, userId) =>
    tx
      .update(wheels)
      .set({ visibility })
      .where(and(eq(wheels.id, id), eq(wheels.userId, userId), eq(wheels.status, "saved"))),
  );
}

export async function setPlanVisibility(
  input: z.input<typeof visibilitySchema>,
): Promise<ActionResult> {
  return change(visibilitySchema, input, (tx, { id, visibility }, userId) =>
    tx
      .update(areaPlans)
      .set({ visibility })
      .where(
        and(eq(areaPlans.id, id), eq(areaPlans.userId, userId), isNull(areaPlans.archivedAt)),
      ),
  );
}

export async function addComment(input: z.input<typeof commentSchema>): Promise<ActionResult> {
  return change(commentSchema, input, async (tx, { id, target, body }, userId) => {
    const columns =
      "planId" in target
        ? { areaPlanId: target.planId }
        : { wheelId: target.wheelId, areaId: target.areaId };
    await tx.execute(sql`
      insert into app.comments (id, author_id, wheel_id, area_id, area_plan_id, body)
      values (
        ${id}, ${userId}, ${columns.wheelId ?? null}, ${columns.areaId ?? null},
        ${columns.areaPlanId ?? null}, ${body}
      )
      on conflict (id) do nothing
    `);
    return { rowCount: 1 };
  });
}

export async function deleteComment(id: string): Promise<ActionResult> {
  return change(z.uuid(), id, (tx, commentId, userId) =>
    tx.delete(comments).where(and(eq(comments.id, commentId), eq(comments.authorId, userId))),
  );
}
