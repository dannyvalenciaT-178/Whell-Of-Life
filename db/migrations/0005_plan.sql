create table app.area_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app.profiles (id) on delete cascade,
  area_id text not null references app.areas (id),
  source_wheel_id uuid references app.wheels (id) on delete set null,
  vision text,
  note text,
  visibility text not null default 'private',
  created_at timestamptz(3) not null default now(),
  archived_at timestamptz(3),
  constraint area_plans_visibility check (visibility in ('private', 'team')),
  constraint area_plans_vision_length check (length(vision) <= 1000),
  constraint area_plans_note_length check (length(note) <= 2000)
);

create unique index area_plans_one_open on app.area_plans (user_id, area_id)
  where archived_at is null;
create index area_plans_user_id on app.area_plans (user_id, area_id, archived_at desc);
create index area_plans_source_wheel_id on app.area_plans (source_wheel_id);

create table app.activities (
  id uuid primary key default gen_random_uuid(),
  area_plan_id uuid not null references app.area_plans (id) on delete cascade,
  position smallint not null,
  title text not null,
  due_date date,
  status text not null default 'pending',
  created_at timestamptz(3) not null default now(),
  constraint activities_position check (position between 1 and 3),
  constraint activities_one_per_position unique (area_plan_id, position),
  constraint activities_status check (status in ('pending', 'doing', 'done')),
  constraint activities_title check (length(btrim(title)) between 1 and 160)
);

create table app.goals (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references app.activities (id) on delete cascade,
  title text not null,
  metric_unit text not null,
  tracking_mode text not null,
  start_value numeric(12, 2),
  target_value numeric(12, 2) not null,
  cadence text not null,
  start_date date not null,
  end_date date,
  created_at timestamptz(3) not null default now(),
  constraint goals_title check (length(btrim(title)) between 1 and 160),
  constraint goals_metric_unit check (length(btrim(metric_unit)) between 1 and 24),
  constraint goals_tracking_mode check (tracking_mode in ('sum', 'latest')),
  constraint goals_cadence check (cadence in ('daily', 'weekly', 'monthly', 'once')),
  constraint goals_dates check (end_date >= start_date),
  constraint goals_values check (
    case tracking_mode
      when 'sum' then start_value is null and target_value > 0
      else start_value is not null and start_value <> target_value and cadence = 'once'
    end
  )
);

create index goals_activity_id on app.goals (activity_id);

create table app.progress_logs (
  id uuid primary key,
  goal_id uuid not null references app.goals (id) on delete cascade,
  value numeric(12, 2) not null,
  logged_on date not null,
  note text,
  created_at timestamptz(3) not null default now(),
  constraint progress_logs_note_length check (length(note) <= 500)
);

create index progress_logs_goal_id on app.progress_logs (goal_id, logged_on desc, created_at desc);

create function app.today() returns date
language sql stable security definer set search_path = ''
as $$
  select (now() at time zone coalesce(
    (select timezone from app.profiles where id = app.current_user_id()),
    'America/La_Paz'
  ))::date
$$;

create function app.period_start(p_cadence text, p_day date, p_start date) returns date
language sql immutable set search_path = ''
as $$
  select case p_cadence
    when 'daily' then p_day
    when 'weekly' then date_trunc('week', p_day::timestamp)::date
    when 'monthly' then date_trunc('month', p_day::timestamp)::date
    else p_start
  end
$$;

create function app.open_plan(p_area_id text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_plan_id uuid;
begin
  if not app.is_active() then
    raise exception 'not_allowed';
  end if;

  insert into app.area_plans (user_id, area_id, source_wheel_id)
  values (
    v_user_id,
    p_area_id,
    (
      select id from app.wheels
      where user_id = v_user_id and status = 'saved'
      order by taken_at desc, id desc
      limit 1
    )
  )
  on conflict (user_id, area_id) where archived_at is null do nothing;

  select id into v_plan_id from app.area_plans
  where user_id = v_user_id and area_id = p_area_id and archived_at is null
  for update;
  return v_plan_id;
end
$$;

create function app.add_activity(p_area_id text, p_title text, p_due_date date) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_plan_id uuid := app.open_plan(p_area_id);
  v_position smallint;
  v_id uuid;
begin
  select min(n) into v_position from generate_series(1, 3) as n
  where not exists (
    select from app.activities where area_plan_id = v_plan_id and position = n
  );
  if v_position is null then
    raise exception 'activities_full';
  end if;

  insert into app.activities (area_plan_id, position, title, due_date)
  values (v_plan_id, v_position, p_title, p_due_date)
  returning id into v_id;
  return v_id;
end
$$;

create function app.log_progress(
  p_id uuid,
  p_goal_id uuid,
  p_value numeric,
  p_logged_on date,
  p_note text default null
) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_goal app.goals;
begin
  if not app.is_active() then
    raise exception 'not_allowed';
  end if;

  select g.* into v_goal
  from app.goals g
  join app.activities a on a.id = g.activity_id
  join app.area_plans p on p.id = a.area_plan_id
  where g.id = p_goal_id and p.user_id = app.current_user_id() and p.archived_at is null;
  if not found then
    raise exception 'not_found';
  end if;

  if exists (select from app.progress_logs where id = p_id and goal_id = p_goal_id) then
    return;
  end if;
  if v_goal.tracking_mode = 'sum' and p_value <= 0 then
    raise exception 'progress_value';
  end if;
  if p_logged_on > app.today() then
    raise exception 'progress_future';
  end if;
  if p_logged_on < v_goal.start_date or p_logged_on > v_goal.end_date then
    raise exception 'progress_dates';
  end if;

  insert into app.progress_logs (id, goal_id, value, logged_on, note)
  values (p_id, p_goal_id, p_value, p_logged_on, p_note);
  update app.activities set status = 'doing'
  where id = v_goal.activity_id and status = 'pending';
end
$$;

create view app.goal_progress with (security_invoker = true) as
select
  g.id as goal_id,
  g.activity_id,
  measured.value as current_value,
  floor(100 * greatest(0, least(1,
    (measured.value - coalesce(g.start_value, 0))
      / (g.target_value - coalesce(g.start_value, 0))
  )))::integer as percent
from app.goals g
cross join lateral (select least(app.today(), g.end_date) as day) reference
cross join lateral (
  select case g.tracking_mode
    when 'sum' then (
      select coalesce(sum(l.value), 0) from app.progress_logs l
      where l.goal_id = g.id
        and l.logged_on between app.period_start(g.cadence, reference.day, g.start_date)
          and reference.day
    )
    else coalesce(
      (
        select l.value from app.progress_logs l
        where l.goal_id = g.id and l.logged_on <= reference.day
        order by l.logged_on desc, l.created_at desc
        limit 1
      ),
      g.start_value
    )
  end as value
) measured;

create view app.activity_progress with (security_invoker = true) as
select
  a.id as activity_id,
  a.area_plan_id,
  case when a.status = 'done' then 100 else coalesce(floor(avg(p.percent)), 0) end::integer
    as percent
from app.activities a
left join app.goal_progress p on p.activity_id = a.id
group by a.id;

create view app.plan_progress with (security_invoker = true) as
select area_plan_id, count(*)::integer as activities, floor(avg(percent))::integer as percent
from app.activity_progress
group by area_plan_id;

create function app.goal_periods(p_goal_id uuid, p_count integer)
returns table (starts_on date, value numeric, percent integer)
language sql stable set search_path = ''
as $$
  with goal as (
    select g.*, least(app.today(), g.end_date) as day,
           ('1 ' || case g.cadence
             when 'daily' then 'day' when 'weekly' then 'week' else 'month'
           end)::interval as step
    from app.goals g
    where g.id = p_goal_id and g.cadence <> 'once' and g.start_date <= app.today()
  ),
  periods as (
    select goal.id, goal.target_value, goal.day, period::date as starts_on,
           (period + goal.step)::date as ends_before
    from goal
    cross join lateral generate_series(
      greatest(
        app.period_start(goal.cadence, goal.start_date, goal.start_date)::timestamp,
        app.period_start(goal.cadence, goal.day, goal.start_date)::timestamp
          - (least(p_count, 31) - 1) * goal.step
      ),
      app.period_start(goal.cadence, goal.day, goal.start_date)::timestamp,
      goal.step
    ) as period
  )
  select p.starts_on, coalesce(sum(l.value), 0),
         floor(100 * least(1, coalesce(sum(l.value), 0) / p.target_value))::integer
  from periods p
  left join app.progress_logs l
    on l.goal_id = p.id and l.logged_on >= p.starts_on
    and l.logged_on < p.ends_before and l.logged_on <= p.day
  group by p.starts_on, p.target_value
  order by p.starts_on
$$;

alter table app.area_plans enable row level security;
alter table app.activities enable row level security;
alter table app.goals enable row level security;
alter table app.progress_logs enable row level security;

create policy area_plans_read_own on app.area_plans for select to wol_member
  using (user_id = (select app.current_user_id()) and (select app.is_active()));

create policy area_plans_update_own on app.area_plans for update to wol_member
  using (
    user_id = (select app.current_user_id()) and (select app.is_active()) and archived_at is null
  )
  with check (user_id = (select app.current_user_id()) and (select app.is_active()));

create policy area_plans_delete_own on app.area_plans for delete to wol_member
  using (user_id = (select app.current_user_id()) and (select app.is_active()));

create function app.can_edit_plan(p_plan_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select app.is_active() and exists (
    select from app.area_plans
    where id = p_plan_id and user_id = app.current_user_id() and archived_at is null
  )
$$;

create function app.can_edit_activity(p_activity_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select app.can_edit_plan(
    (select area_plan_id from app.activities where id = p_activity_id)
  )
$$;

create policy activities_read on app.activities for select to wol_member
  using (exists (select from app.area_plans p where p.id = area_plan_id));
create policy activities_update on app.activities for update to wol_member
  using (app.can_edit_plan(area_plan_id));
create policy activities_delete on app.activities for delete to wol_member
  using (app.can_edit_plan(area_plan_id));

create policy goals_read on app.goals for select to wol_member
  using (exists (select from app.activities a where a.id = activity_id));
create policy goals_create on app.goals for insert to wol_member
  with check (app.can_edit_activity(activity_id));
create policy goals_update on app.goals for update to wol_member
  using (app.can_edit_activity(activity_id));
create policy goals_delete on app.goals for delete to wol_member
  using (app.can_edit_activity(activity_id));

create policy progress_logs_read on app.progress_logs for select to wol_member
  using (exists (select from app.goals g where g.id = goal_id));
create policy progress_logs_delete on app.progress_logs for delete to wol_member
  using (exists (
    select from app.goals g where g.id = goal_id and app.can_edit_activity(g.activity_id)
  ));

grant select, delete on app.area_plans, app.activities, app.goals, app.progress_logs to wol_member;
grant update (vision, note, visibility, archived_at) on app.area_plans to wol_member;
grant update (title, due_date, status) on app.activities to wol_member;
grant insert (
  activity_id, title, metric_unit, tracking_mode, start_value, target_value, cadence,
  start_date, end_date
) on app.goals to wol_member;
grant update (title, metric_unit, start_value, target_value, cadence, end_date)
  on app.goals to wol_member;
grant select on app.goal_progress, app.activity_progress, app.plan_progress to wol_member;

revoke all on all functions in schema app from public;
grant execute on function
  app.today(),
  app.period_start(text, date, date),
  app.open_plan(text),
  app.add_activity(text, text, date),
  app.log_progress(uuid, uuid, numeric, date, text),
  app.goal_periods(uuid, integer),
  app.can_edit_plan(uuid),
  app.can_edit_activity(uuid)
to wol_member;
