"use client";

import { ActionButton } from "@/components/ui/action-button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { t } from "@/i18n";
import type { ActionResult } from "@/lib/action-result";
import { leaveTo } from "@/lib/leave-to";
import { leaveTeam, removePerson, setTeamArchived } from "../actions";

async function thenLeave(action: Promise<ActionResult>, path: string): Promise<ActionResult> {
  const result = await action;
  if (result.ok) leaveTo(path);
  return result;
}

export function LeaveTeam({ id }: { id: string }) {
  const text = t.teams.member;
  return (
    <ConfirmButton
      label={text.leave}
      title={text.leaveTitle}
      body={text.leaveBody}
      confirmLabel={text.leave}
      variant="secondary"
      action={() => thenLeave(leaveTeam(id), "/equipos")}
    />
  );
}

export function ArchiveTeam({ id }: { id: string }) {
  const text = t.teams.archive;
  return (
    <ConfirmButton
      label={text.action}
      title={text.confirmTitle}
      body={text.confirmBody}
      confirmLabel={text.action}
      variant="secondary"
      action={() => thenLeave(setTeamArchived({ id, archived: true }), "/equipos")}
    />
  );
}

export function RestoreTeam({ id, name }: { id: string; name: string }) {
  const text = t.teams.archive;
  return (
    <ActionButton
      label={text.restore}
      accessibleLabel={t.admin.actionFor(text.restore, name)}
      action={() => setTeamArchived({ id, archived: false })}
    />
  );
}

export function RemovePerson({ teamId, userId }: { teamId: string; userId: string }) {
  const text = t.teams.person;
  return (
    <ConfirmButton
      label={text.remove}
      title={text.removeTitle}
      body={text.removeBody}
      confirmLabel={text.remove}
      variant="secondary"
      action={() => thenLeave(removePerson({ teamId, userId }), `/equipos/${teamId}`)}
    />
  );
}
