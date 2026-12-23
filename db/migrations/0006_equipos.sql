create table app.teams (
  id uuid primary key default gen_random_uuid(),
  created_by uuid references app.profiles (id) on delete set null,
  name text not null,
  description text,
  created_at timestamptz(3) not null default now(),
  archived_at timestamptz(3),
  constraint teams_name check (length(btrim(name)) between 1 and 80),
  constraint teams_description_length check (length(description) <= 500)
);

create table app.team_members (
  team_id uuid not null references app.teams (id) on delete cascade,
  user_id uuid not null references app.profiles (id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz(3) not null default now(),
  primary key (team_id, user_id),
  constraint team_members_role check (role in ('member', 'coach'))
);

create index team_members_user_id on app.team_members (user_id);

alter table app.invitations
  add column team_id uuid references app.teams (id) on delete cascade;
create index invitations_team_id on app.invitations (team_id, created_at desc);

create table app.comments (
  id uuid primary key,
  author_id uuid not null references app.profiles (id) on delete cascade,
  wheel_id uuid references app.wheels (id) on delete cascade,
  area_id text references app.areas (id),
  area_plan_id uuid references app.area_plans (id) on delete cascade,
  body text not null,
  created_at timestamptz(3) not null default now(),
  constraint comments_body check (length(btrim(body)) between 1 and 2000),
  constraint comments_target check (
    (wheel_id is not null and area_id is not null and area_plan_id is null)
    or (wheel_id is null and area_id is null and area_plan_id is not null)
  )
);

create index comments_wheel_id on app.comments (wheel_id, created_at desc);
create index comments_area_plan_id on app.comments (area_plan_id, created_at desc);
create index comments_author_id on app.comments (author_id);

create function app.is_coach() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from app.profiles
    where id = app.current_user_id() and status = 'active' and role = 'coach'
  )
$$;

create function app.coached_teams() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select t.id
  from app.team_members m
  join app.teams t on t.id = m.team_id
  where m.user_id = app.current_user_id() and m.role = 'coach'
    and t.archived_at is null and app.is_coach()
$$;

create function app.coached_people() returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select distinct m.user_id
  from app.team_members m
  join app.profiles p on p.id = m.user_id
  where m.team_id in (select app.coached_teams()) and m.role = 'member' and p.status = 'active'
$$;

create function app.team_is_open(p_team_id uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from app.teams t
    join app.team_members m on m.team_id = t.id and m.role = 'coach'
    join app.profiles p on p.id = m.user_id and p.role = 'coach' and p.status = 'active'
    where t.id = p_team_id and t.archived_at is null
  )
$$;

create function app.team_coaches(p_team_id uuid) returns jsonb
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'name', u.first_names,
        'paternalSurname', u.paternal_surname,
        'maternalSurname', u.maternal_surname
      )
      order by m.joined_at, m.user_id
    ),
    '[]'::jsonb
  )
  from app.team_members m
  join app.profiles p on p.id = m.user_id and p.role = 'coach' and p.status = 'active'
  join identity.users u on u.id = m.user_id
  where m.team_id = p_team_id and m.role = 'coach'
$$;

create function app.unshare_without_team(p_user_ids uuid[]) returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_alone uuid[];
begin
  select array_agg(person) into v_alone
  from unnest(p_user_ids) as person
  where not exists (
    select from app.team_members m
    join app.teams t on t.id = m.team_id
    where m.user_id = person and m.role = 'member' and t.archived_at is null
  );
  update app.wheels set visibility = 'private'
  where user_id = any (v_alone) and visibility = 'team';
  update app.area_plans set visibility = 'private'
  where user_id = any (v_alone) and visibility = 'team';
end
$$;

create function app.create_team(p_name text, p_description text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_team_id uuid;
begin
  if not app.is_coach() then
    raise exception 'not_allowed';
  end if;
  insert into app.teams (created_by, name, description)
  values (app.current_user_id(), p_name, p_description)
  returning id into v_team_id;
  insert into app.team_members (team_id, user_id, role)
  values (v_team_id, app.current_user_id(), 'coach');
  return v_team_id;
end
$$;

create function app.update_team(p_team_id uuid, p_name text, p_description text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_team_id not in (select app.coached_teams()) then
    raise exception 'not_found';
  end if;
  update app.teams set name = p_name, description = p_description where id = p_team_id;
end
$$;

create function app.set_team_archived(p_team_id uuid, p_archived boolean) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_coach() or not exists (
    select from app.team_members
    where team_id = p_team_id and user_id = app.current_user_id() and role = 'coach'
  ) then
    raise exception 'not_found';
  end if;
  update app.teams set archived_at = case when p_archived then now() end
  where id = p_team_id and (archived_at is null) = p_archived;
  if p_archived then
    perform app.unshare_without_team(array(
      select user_id from app.team_members where team_id = p_team_id and role = 'member'
    ));
  end if;
end
$$;

create function app.leave_team(p_team_id uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_active() or (
    p_user_id <> app.current_user_id() and p_team_id not in (select app.coached_teams())
  ) then
    raise exception 'not_found';
  end if;
  delete from app.team_members
  where team_id = p_team_id and user_id = p_user_id and role = 'member';
  if not found then
    raise exception 'not_found';
  end if;
  perform app.unshare_without_team(array[p_user_id]);
end
$$;

create function app.my_teams() returns table (
  id uuid,
  name text,
  description text,
  role text,
  archived boolean,
  joined_at timestamptz,
  people integer,
  coaches jsonb
)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.name, t.description, m.role, t.archived_at is not null, m.joined_at,
    case when m.role = 'coach' then (
      select count(*)::integer
      from app.team_members o
      join app.profiles p on p.id = o.user_id and p.status = 'active'
      where o.team_id = t.id and o.role = 'member'
    ) end,
    app.team_coaches(t.id)
  from app.team_members m
  join app.teams t on t.id = m.team_id
  where m.user_id = app.current_user_id() and app.is_active()
    and case m.role when 'coach' then app.is_coach() else t.archived_at is null end
  order by t.archived_at nulls first, lower(t.name), t.id
$$;

create function app.team_people(p_team_id uuid) returns table (
  user_id uuid,
  first_names text,
  paternal_surname text,
  maternal_surname text,
  joined_at timestamptz
)
language sql stable security definer set search_path = '' rows 100
as $$
  select m.user_id, u.first_names, u.paternal_surname, u.maternal_surname, m.joined_at
  from app.team_members m
  join app.profiles p on p.id = m.user_id and p.status = 'active'
  join identity.users u on u.id = m.user_id
  where m.team_id = p_team_id and m.role = 'member'
    and p_team_id in (select app.coached_teams())
$$;

create function app.day_start(p_day date) returns timestamptz
language sql stable security definer set search_path = ''
as $$
  select p_day::timestamp at time zone coalesce(
    (select timezone from app.profiles where id = app.current_user_id()),
    'America/La_Paz'
  )
$$;

create function app.team_wheels(p_team_id uuid, p_from date, p_to date)
returns table (user_id uuid, wheel_id uuid, taken_at timestamptz)
language sql stable set search_path = '' rows 100
as $$
  select p.user_id, w.id, w.taken_at
  from app.team_people(p_team_id) p
  cross join lateral (
    select id, taken_at from app.wheels
    where user_id = p.user_id and status = 'saved' and visibility = 'team'
      and taken_at >= app.day_start(p_from) and taken_at < app.day_start(p_to + 1)
    order by taken_at desc, id desc
    limit 1
  ) w
$$;

create function app.team_summary(p_team_id uuid, p_from date, p_to date)
returns table (area_id text, average numeric, lowest smallint, highest smallint, people integer)
language sql stable set search_path = ''
as $$
  select s.area_id, round(avg(s.current_score), 1), min(s.current_score), max(s.current_score),
         count(*)::integer
  from app.team_wheels(p_team_id, p_from, p_to) w
  join app.wheel_scores s on s.wheel_id = w.wheel_id and s.current_score is not null
  group by s.area_id
$$;

create function app.team_heatmap(
  p_team_id uuid,
  p_from date,
  p_to date,
  p_area_id text,
  p_after uuid,
  p_limit integer
) returns table (
  user_id uuid,
  first_names text,
  paternal_surname text,
  maternal_surname text,
  taken_at timestamptz,
  scores jsonb
)
language sql stable set search_path = ''
as $$
  with people as materialized (
    select p.*, w.wheel_id, w.taken_at,
      (
        case when p_area_id is null then '' else coalesce(lpad(s.current_score::text, 2, '0'), '99') end
        || translate(
          lower(concat_ws(' ', p.first_names, p.paternal_surname, p.maternal_surname)),
          'ÁÉÍÓÚÜÑáéíóúüñ', 'aeiouunaeiouun'
        )
      ) collate "C" as sort_key
    from app.team_people(p_team_id) p
    left join app.team_wheels(p_team_id, p_from, p_to) w on w.user_id = p.user_id
    left join app.wheel_scores s on s.wheel_id = w.wheel_id and s.area_id = p_area_id
  ),
  page as (
    select * from people
    where p_after is null
      or (sort_key, user_id) > (select a.sort_key, a.user_id from people a where a.user_id = p_after)
    order by sort_key, user_id
    limit least(greatest(p_limit, 1), 101)
  )
  select page.user_id, page.first_names, page.paternal_surname, page.maternal_surname, page.taken_at,
    (
      select coalesce(jsonb_object_agg(s.area_id, s.current_score), '{}'::jsonb)
      from app.wheel_scores s
      where s.wheel_id = page.wheel_id and s.current_score is not null
    )
  from page
  order by page.sort_key, page.user_id
$$;

create function app.team_trend(p_team_id uuid, p_from date, p_to date)
returns table (
  month date, area_id text, average numeric, lowest smallint, highest smallint, people integer
)
language sql stable set search_path = ''
as $$
  with shared as materialized (
    select w.id, w.taken_at,
      lead(w.taken_at) over (partition by w.user_id order by w.taken_at, w.id) as replaced_at
    from app.team_people(p_team_id) p
    join app.wheels w on w.user_id = p.user_id
    where w.status = 'saved' and w.visibility = 'team'
      and w.taken_at >= app.day_start(p_from) and w.taken_at < app.day_start(p_to + 1)
  ),
  months as materialized (
    select start::date as month,
      app.day_start(least((start + interval '1 month')::date, p_to + 1)) as ends_before
    from generate_series(
      date_trunc('month', p_from::timestamp), date_trunc('month', p_to::timestamp), interval '1 month'
    ) start
  )
  select m.month, s.area_id, round(avg(s.current_score), 1), min(s.current_score),
         max(s.current_score), count(*)::integer
  from months m
  join shared w on w.taken_at < m.ends_before
    and (w.replaced_at is null or w.replaced_at >= m.ends_before)
  join app.wheel_scores s on s.wheel_id = w.id and s.current_score is not null
  group by m.month, s.area_id
  order by m.month
$$;

create function app.team_alerts(p_team_id uuid, p_days integer, p_limit integer)
returns table (
  user_id uuid,
  first_names text,
  paternal_surname text,
  maternal_surname text,
  last_wheel_at timestamptz,
  is_stale boolean,
  overdue integer,
  total integer
)
language sql stable set search_path = ''
as $$
  with people as (
    select p.*, last.taken_at as last_wheel_at, coalesce(late.activities, 0) as overdue,
      greatest(last.taken_at, p.joined_at) as active_at
    from app.team_people(p_team_id) p
    left join lateral (
      select max(w.taken_at) as taken_at from app.wheels w
      where w.user_id = p.user_id and w.status = 'saved' and w.visibility = 'team'
    ) last on true
    left join (
      select plan.user_id, count(*)::integer as activities
      from app.area_plans plan
      join app.activities a on a.area_plan_id = plan.id and a.status <> 'done'
      where plan.visibility = 'team' and plan.archived_at is null
        and (
          a.due_date < app.today()
          or exists (
            select from app.goals g
            join app.goal_progress progress on progress.goal_id = g.id
            where g.activity_id = a.id and g.end_date < app.today() and progress.percent < 100
          )
        )
      group by plan.user_id
    ) late on late.user_id = p.user_id
  )
  select people.user_id, people.first_names, people.paternal_surname, people.maternal_surname,
    people.last_wheel_at, people.active_at < now() - make_interval(days => p_days), people.overdue,
    count(*) over ()::integer
  from people
  where people.overdue > 0 or people.active_at < now() - make_interval(days => p_days)
  order by people.overdue desc, people.active_at, people.user_id
  limit least(greatest(p_limit, 1), 100)
$$;

create function app.comment_author(p_comment_id uuid)
returns table (first_names text, paternal_surname text, maternal_surname text)
language sql stable security definer set search_path = '' rows 1
as $$
  select u.first_names, u.paternal_surname, u.maternal_surname
  from app.comments c
  join identity.users u on u.id = c.author_id
  left join app.wheels w on w.id = c.wheel_id
  left join app.area_plans p on p.id = c.area_plan_id
  where c.id = p_comment_id
    and app.current_user_id() in (c.author_id, w.user_id, p.user_id)
$$;

create or replace function app.invitation_state(p_token_hash text) returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (
      select case
        when i.revoked_at is not null then 'revoked'
        when i.team_id is not null and not app.team_is_open(i.team_id) then 'revoked'
        when i.expires_at <= now() then 'expired'
        when i.used_count >= i.max_uses then 'used_up'
        else 'valid'
      end
      from app.invitations i
      where i.token_hash = p_token_hash
    ),
    'unknown'
  )
$$;

create function app.invitation_team(p_token_hash text)
returns table (team_id uuid, name text, coaches jsonb, joined boolean)
language sql stable security definer set search_path = '' rows 1
as $$
  select t.id, t.name, app.team_coaches(t.id), exists (
    select from app.team_members m where m.team_id = t.id and m.user_id = app.current_user_id()
  )
  from app.invitations i
  join app.teams t on t.id = i.team_id
  where i.token_hash = p_token_hash and i.revoked_at is null and app.team_is_open(t.id)
$$;

create or replace function app.redeem_invitation(p_token_hash text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_invitation app.invitations;
  v_status text;
  v_email text;
  v_verified boolean;
begin
  select p.status, u.email, u.email_verified
  into v_status, v_email, v_verified
  from app.profiles p join identity.users u on u.id = p.id
  where p.id = v_user_id
  for update of p;

  if not found or not v_verified then
    raise exception 'not_allowed';
  end if;
  if v_status not in ('pending', 'active') then
    raise exception 'account_blocked';
  end if;

  select * into v_invitation from app.invitations where token_hash = p_token_hash for update;
  if not found then
    raise exception 'invitation_unknown';
  end if;
  if v_status = 'active' then
    if v_invitation.team_id is null then
      return 'already_active';
    end if;
    if exists (
      select from app.team_members where team_id = v_invitation.team_id and user_id = v_user_id
    ) then
      return 'already_member';
    end if;
  end if;

  if v_invitation.revoked_at is not null
     or (v_invitation.team_id is not null and not app.team_is_open(v_invitation.team_id)) then
    raise exception 'invitation_revoked';
  end if;
  if v_invitation.expires_at <= now() then
    raise exception 'invitation_expired';
  end if;
  if v_invitation.used_count >= v_invitation.max_uses then
    raise exception 'invitation_used_up';
  end if;
  if v_invitation.email is not null and v_invitation.email <> v_email then
    raise exception 'invitation_other_email';
  end if;

  update app.invitations set used_count = used_count + 1 where id = v_invitation.id;
  if v_status = 'pending' then
    update app.profiles
    set status = 'active', invitation_id = v_invitation.id, approved_at = now()
    where id = v_user_id;
  end if;
  if v_invitation.team_id is null then
    return 'activated';
  end if;
  insert into app.team_members (team_id, user_id) values (v_invitation.team_id, v_user_id)
  on conflict do nothing;
  return 'joined';
end
$$;

alter table app.teams enable row level security;
alter table app.team_members enable row level security;
alter table app.comments enable row level security;

create policy wheels_read_shared on app.wheels for select to wol_member
  using (
    status = 'saved' and visibility = 'team'
    and user_id in (select app.coached_people())
  );

create policy area_plans_read_shared on app.area_plans for select to wol_member
  using (visibility = 'team' and user_id in (select app.coached_people()));

create policy comments_read on app.comments for select to wol_member
  using (
    exists (
      select from app.wheels w
      where w.id = comments.wheel_id
        and (select app.current_user_id()) in (w.user_id, comments.author_id)
    )
    or exists (
      select from app.area_plans p
      where p.id = comments.area_plan_id
        and (select app.current_user_id()) in (p.user_id, comments.author_id)
    )
  );

create policy comments_create on app.comments for insert to wol_member
  with check (
    author_id = (select app.current_user_id())
    and (
      exists (
        select from app.wheels w
        where w.id = comments.wheel_id and w.status = 'saved' and w.visibility = 'team'
          and w.user_id in (select app.coached_people())
      )
      or exists (
        select from app.area_plans p
        where p.id = comments.area_plan_id and p.visibility = 'team' and p.archived_at is null
          and p.user_id in (select app.coached_people())
      )
    )
  );

create policy comments_delete on app.comments for delete to wol_member
  using (author_id = (select app.current_user_id()) and (select app.is_active()));

drop policy invitations_admin_read on app.invitations;
drop policy invitations_admin_create on app.invitations;
drop policy invitations_admin_revoke on app.invitations;

create policy invitations_read on app.invitations for select to wol_member
  using (
    case when team_id is null then (select app.is_admin())
    else team_id in (select app.coached_teams()) end
  );

create policy invitations_create on app.invitations for insert to wol_member
  with check (
    created_by = (select app.current_user_id())
    and case when team_id is null then (select app.is_admin())
      else team_id in (select app.coached_teams()) end
  );

create policy invitations_revoke on app.invitations for update to wol_member
  using (
    case when team_id is null then (select app.is_admin())
    else team_id in (select app.coached_teams()) end
  );

grant select (team_id), insert (team_id) on app.invitations to wol_member;
grant select, delete on app.comments to wol_member;
grant insert (id, author_id, wheel_id, area_id, area_plan_id, body) on app.comments to wol_member;

revoke all on all functions in schema app from public;
grant execute on function
  app.is_coach(),
  app.coached_teams(),
  app.coached_people(),
  app.create_team(text, text),
  app.update_team(uuid, text, text),
  app.set_team_archived(uuid, boolean),
  app.leave_team(uuid, uuid),
  app.my_teams(),
  app.team_people(uuid),
  app.day_start(date),
  app.team_wheels(uuid, date, date),
  app.team_summary(uuid, date, date),
  app.team_heatmap(uuid, date, date, text, uuid, integer),
  app.team_trend(uuid, date, date),
  app.team_alerts(uuid, integer, integer),
  app.comment_author(uuid),
  app.invitation_team(text)
to wol_member;
