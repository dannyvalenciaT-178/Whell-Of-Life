create index wheels_history on app.wheels (user_id, taken_at desc, id desc) where status = 'saved';
drop index app.wheels_user_id_taken_at;

create function app.save_wheel(
  p_id uuid,
  p_scores jsonb,
  p_updated_at timestamptz,
  p_from_draft boolean
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_updated_at timestamptz(3) := least(p_updated_at, now());
begin
  perform from app.profiles where id = v_user_id and status = 'active' for update;
  if not found then
    raise exception 'not_allowed';
  end if;

  if exists (
    select from app.wheels where id = p_id and user_id = v_user_id and status = 'saved'
  ) then
    return p_id;
  end if;

  if not exists (
    select from jsonb_to_recordset(p_scores) as s (current smallint)
    where s.current is not null
  ) then
    raise exception 'wheel_empty';
  end if;

  insert into app.wheels (id, user_id, status, taken_at, client_updated_at)
  values (
    p_id, v_user_id, 'saved', now(),
    case when p_from_draft then v_updated_at else 'epoch'::timestamptz end
  );
  insert into app.wheel_scores (wheel_id, area_id, current_score, desired_score, goal_score)
  select p_id, s."areaId", s.current, s.desired, s.goal
  from jsonb_to_recordset(p_scores)
    as s ("areaId" text, current smallint, desired smallint, goal smallint);

  if p_from_draft then
    delete from app.wheels
    where user_id = v_user_id and status = 'draft' and client_updated_at <= v_updated_at;
  end if;
  return p_id;
end
$$;

create function app.save_draft(p_scores jsonb, p_updated_at timestamptz) returns boolean
language plpgsql set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_updated_at timestamptz(3) := least(p_updated_at, now());
  v_wheel_id uuid;
begin
  if not app.is_active() then
    raise exception 'not_allowed';
  end if;

  if exists (
    select from app.wheels
    where user_id = v_user_id and status = 'saved' and client_updated_at >= v_updated_at
  ) then
    return false;
  end if;

  if not exists (
    select from jsonb_to_recordset(p_scores) as s (current smallint, desired smallint, goal smallint)
    where coalesce(s.current, s.desired, s.goal) is not null
  ) then
    delete from app.wheels
    where user_id = v_user_id and status = 'draft' and client_updated_at <= v_updated_at;
    return found;
  end if;

  insert into app.wheels as w (user_id, status, client_updated_at)
  values (v_user_id, 'draft', v_updated_at)
  on conflict (user_id) where status = 'draft'
  do update set client_updated_at = excluded.client_updated_at
    where w.client_updated_at <= excluded.client_updated_at
  returning w.id into v_wheel_id;
  if v_wheel_id is null then
    return false;
  end if;

  delete from app.wheel_scores where wheel_id = v_wheel_id;
  insert into app.wheel_scores (wheel_id, area_id, current_score, desired_score, goal_score)
  select v_wheel_id, s."areaId", s.current, s.desired, s.goal
  from jsonb_to_recordset(p_scores)
    as s ("areaId" text, current smallint, desired smallint, goal smallint);
  return true;
end
$$;

revoke all on all functions in schema app from public;
grant execute on function
  app.save_wheel(uuid, jsonb, timestamptz, boolean),
  app.save_draft(jsonb, timestamptz)
to wol_member;
