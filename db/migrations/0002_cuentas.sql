create table app.invitations (
  id uuid primary key default gen_random_uuid(),
  created_by uuid,
  email text,
  token_hash text not null unique,
  max_uses integer not null default 1,
  used_count integer not null default 0,
  expires_at timestamptz(3) not null,
  revoked_at timestamptz(3),
  created_at timestamptz(3) not null default now(),
  constraint invitations_email_lowercase check (email = lower(email)),
  constraint invitations_max_uses check (max_uses between 1 and 500),
  constraint invitations_used_count check (used_count between 0 and max_uses),
  constraint invitations_token_hash check (token_hash ~ '^[0-9a-f]{64}$')
);

create table app.profiles (
  id uuid primary key references identity.users (id) on delete cascade,
  timezone text not null default 'America/La_Paz',
  role text not null default 'member',
  is_admin boolean not null default false,
  status text not null default 'pending',
  invitation_id uuid references app.invitations (id) on delete set null,
  approved_by uuid references app.profiles (id) on delete set null,
  approved_at timestamptz(3),
  created_at timestamptz(3) not null default now(),
  constraint profiles_role check (role in ('member', 'coach')),
  constraint profiles_status check (status in ('pending', 'active', 'rejected', 'suspended'))
);

create index profiles_status_created_at on app.profiles (status, created_at desc, id desc);

alter table app.invitations
  add constraint invitations_created_by_fkey
  foreign key (created_by) references app.profiles (id) on delete set null;

create function app.create_profile() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into app.profiles (id) values (new.id);
  return new;
end
$$;

create trigger create_profile
after insert on identity.users
for each row execute function app.create_profile();

create function app.current_user_id() returns uuid
language sql stable set search_path = ''
as $$
  select nullif(current_setting('app.user_id', true), '')::uuid
$$;

create function app.is_active() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from app.profiles where id = app.current_user_id() and status = 'active'
  )
$$;

create function app.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select from app.profiles
    where id = app.current_user_id() and status = 'active' and is_admin
  )
$$;

create function app.list_accounts(
  p_status text,
  p_before timestamptz default null,
  p_before_id uuid default null,
  p_limit integer default 50
) returns table (
  id uuid,
  first_names text,
  paternal_surname text,
  maternal_surname text,
  email text,
  role text,
  is_admin boolean,
  status text,
  invited boolean,
  created_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'not_allowed';
  end if;
  return query
    select p.id, u.first_names, u.paternal_surname, u.maternal_surname, u.email,
           p.role, p.is_admin, p.status, p.invitation_id is not null, p.created_at::timestamptz
    from app.profiles p
    join identity.users u on u.id = p.id
    where p.status = p_status
      and u.email_verified
      and (p_before is null or (p.created_at, p.id) < (p_before, p_before_id))
    order by p.created_at desc, p.id desc
    limit least(greatest(p_limit, 1), 100);
end
$$;

create function app.set_account_status(p_user_id uuid, p_status text)
returns table (email text, first_names text, previous_status text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_previous text;
begin
  if not app.is_admin() then
    raise exception 'not_allowed';
  end if;
  if p_user_id = app.current_user_id() then
    raise exception 'own_account';
  end if;

  select p.status into v_previous from app.profiles p where p.id = p_user_id for update;
  if not found then
    raise exception 'account_not_found';
  end if;
  if (v_previous, p_status) not in (
    ('pending', 'active'), ('pending', 'rejected'), ('rejected', 'active'),
    ('active', 'suspended'), ('suspended', 'active')
  ) then
    raise exception 'status_changed';
  end if;

  update app.profiles p
  set status = p_status,
      approved_by = case when p_status = 'active' then app.current_user_id() else p.approved_by end,
      approved_at = case when p_status = 'active' then now() else p.approved_at end
  where p.id = p_user_id;

  return query
    select u.email, u.first_names, v_previous from identity.users u where u.id = p_user_id;
end
$$;

create function app.set_account_role(p_user_id uuid, p_role text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not app.is_admin() then
    raise exception 'not_allowed';
  end if;
  update app.profiles set role = p_role where id = p_user_id and status = 'active';
  if not found then
    raise exception 'account_not_found';
  end if;
end
$$;

create function app.invitation_state(p_token_hash text) returns text
language sql stable security definer set search_path = ''
as $$
  select coalesce(
    (
      select case
        when i.revoked_at is not null then 'revoked'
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

create function app.redeem_invitation(p_token_hash text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_invitation app.invitations;
  v_status text;
  v_email text;
  v_verified boolean;
begin
  select p.status, u.email, u.email_verified
  into v_status, v_email, v_verified
  from app.profiles p join identity.users u on u.id = p.id
  where p.id = app.current_user_id()
  for update of p;

  if not found or not v_verified then
    raise exception 'not_allowed';
  end if;
  if v_status = 'active' then
    return 'already_active';
  end if;
  if v_status <> 'pending' then
    raise exception 'account_blocked';
  end if;

  select * into v_invitation from app.invitations where token_hash = p_token_hash for update;
  if not found then
    raise exception 'invitation_unknown';
  end if;
  if v_invitation.revoked_at is not null then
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
  update app.profiles
  set status = 'active', invitation_id = v_invitation.id, approved_at = now()
  where id = app.current_user_id();
  return 'activated';
end
$$;

alter table app.profiles enable row level security;
alter table app.invitations enable row level security;

create policy profiles_read_own on app.profiles for select to wol_member
  using (id = (select app.current_user_id()));

create policy invitations_admin_read on app.invitations for select to wol_member
  using ((select app.is_admin()));

create policy invitations_admin_create on app.invitations for insert to wol_member
  with check ((select app.is_admin()) and created_by = (select app.current_user_id()));

create policy invitations_admin_revoke on app.invitations for update to wol_member
  using ((select app.is_admin())) with check ((select app.is_admin()));

grant usage on schema app to wol_member;
grant select on app.profiles to wol_member;
grant select (id, created_by, email, max_uses, used_count, expires_at, revoked_at, created_at)
  on app.invitations to wol_member;
grant insert (created_by, email, token_hash, max_uses, expires_at) on app.invitations to wol_member;
grant update (revoked_at) on app.invitations to wol_member;

revoke all on all functions in schema app from public;
grant execute on function
  app.current_user_id(),
  app.is_active(),
  app.is_admin(),
  app.list_accounts(text, timestamptz, uuid, integer),
  app.set_account_status(uuid, text),
  app.set_account_role(uuid, text),
  app.invitation_state(text),
  app.redeem_invitation(text)
to wol_member;
