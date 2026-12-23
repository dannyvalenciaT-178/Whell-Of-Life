create table app.areas (
  id text primary key,
  name text not null,
  position smallint not null unique
);

insert into app.areas (position, id, name) values
  (1, 'crecimiento', 'Crecimiento personal'),
  (2, 'negocios-estudios', 'Negocios/Estudios'),
  (3, 'familia', 'Familia'),
  (4, 'salud', 'Salud'),
  (5, 'amigos', 'Amigos'),
  (6, 'recreacion', 'Recreación/Diversión'),
  (7, 'amor', 'Amor'),
  (8, 'contribucion', 'Contribución'),
  (9, 'finanzas', 'Finanzas'),
  (10, 'espiritual', 'Espiritual');

create table app.wheels (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app.profiles (id) on delete cascade,
  title text,
  status text not null default 'draft',
  visibility text not null default 'private',
  reflection text,
  taken_at timestamptz(3),
  client_updated_at timestamptz(3) not null default now(),
  created_at timestamptz(3) not null default now(),
  constraint wheels_status check (status in ('draft', 'saved')),
  constraint wheels_visibility check (visibility in ('private', 'team')),
  constraint wheels_saved_has_date check (status = 'draft' or taken_at is not null),
  constraint wheels_title_length check (length(title) <= 120),
  constraint wheels_reflection_length check (length(reflection) <= 4000)
);

create unique index wheels_one_draft on app.wheels (user_id) where status = 'draft';
create index wheels_user_id_taken_at on app.wheels (user_id, taken_at desc);

create table app.wheel_scores (
  wheel_id uuid not null references app.wheels (id) on delete cascade,
  area_id text not null references app.areas (id),
  current_score smallint,
  desired_score smallint,
  goal_score smallint,
  note text,
  primary key (wheel_id, area_id),
  constraint wheel_scores_current check (current_score between 0 and 10),
  constraint wheel_scores_desired check (desired_score between 0 and 10),
  constraint wheel_scores_goal check (goal_score between 0 and 10),
  constraint wheel_scores_note_length check (length(note) <= 2000)
);

create index wheel_scores_area_id on app.wheel_scores (area_id);

create function app.protect_saved_wheel() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if (new.status, new.taken_at, new.client_updated_at)
     is distinct from (old.status, old.taken_at, old.client_updated_at) then
    raise exception 'wheel_is_saved';
  end if;
  return new;
end
$$;

create trigger protect_saved_wheel
before update on app.wheels
for each row when (old.status = 'saved')
execute function app.protect_saved_wheel();

create function app.save_initial_wheel(p_scores jsonb) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_wheel_id uuid;
begin
  perform from app.profiles
  where id = v_user_id and status in ('pending', 'active')
  for update;
  if not found then
    raise exception 'not_allowed';
  end if;
  if exists (select from app.wheels where user_id = v_user_id) then
    raise exception 'wheel_exists';
  end if;
  if not exists (
    select from jsonb_to_recordset(p_scores) as s (current smallint)
    where s.current is not null
  ) then
    raise exception 'wheel_empty';
  end if;

  insert into app.wheels (user_id, status, taken_at)
  values (v_user_id, 'saved', now())
  returning id into v_wheel_id;

  insert into app.wheel_scores (wheel_id, area_id, current_score, desired_score, goal_score)
  select v_wheel_id, s."areaId", s.current, s.desired, s.goal
  from jsonb_to_recordset(p_scores)
    as s ("areaId" text, current smallint, desired smallint, goal smallint);

  return v_wheel_id;
end
$$;

create function app.can_read_own_wheels() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from app.profiles
    where id = app.current_user_id() and status in ('pending', 'active')
  )
$$;

alter table app.areas enable row level security;
alter table app.wheels enable row level security;
alter table app.wheel_scores enable row level security;

create policy areas_read on app.areas for select to wol_member using (true);

create policy wheels_read_own on app.wheels for select to wol_member
  using (user_id = (select app.current_user_id()) and (select app.can_read_own_wheels()));

create policy wheels_create_own on app.wheels for insert to wol_member
  with check (user_id = (select app.current_user_id()) and (select app.is_active()));

create policy wheels_update_own on app.wheels for update to wol_member
  using (user_id = (select app.current_user_id()) and (select app.is_active()))
  with check (user_id = (select app.current_user_id()) and (select app.is_active()));

create policy wheels_delete_own on app.wheels for delete to wol_member
  using (user_id = (select app.current_user_id()) and (select app.is_active()));

create policy wheel_scores_read on app.wheel_scores for select to wol_member
  using (exists (select from app.wheels w where w.id = wheel_id));

create policy wheel_scores_create on app.wheel_scores for insert to wol_member
  with check (
    (select app.is_active())
    and exists (
      select from app.wheels w
      where w.id = wheel_id and w.user_id = (select app.current_user_id()) and w.status = 'draft'
    )
  );

create policy wheel_scores_update on app.wheel_scores for update to wol_member
  using (
    (select app.is_active())
    and exists (
      select from app.wheels w
      where w.id = wheel_id and w.user_id = (select app.current_user_id()) and w.status = 'draft'
    )
  );

create policy wheel_scores_delete on app.wheel_scores for delete to wol_member
  using (
    (select app.is_active())
    and exists (
      select from app.wheels w
      where w.id = wheel_id and w.user_id = (select app.current_user_id()) and w.status = 'draft'
    )
  );

grant select on app.areas to wol_member;
grant select, delete on app.wheels to wol_member;
grant insert (id, user_id, title, status, visibility, reflection, taken_at, client_updated_at)
  on app.wheels to wol_member;
grant update (title, status, visibility, reflection, taken_at, client_updated_at)
  on app.wheels to wol_member;
grant select, insert, delete on app.wheel_scores to wol_member;
grant update (current_score, desired_score, goal_score, note) on app.wheel_scores to wol_member;

revoke all on all functions in schema app from public;
grant execute on function app.save_initial_wheel(jsonb), app.can_read_own_wheels() to wol_member;
