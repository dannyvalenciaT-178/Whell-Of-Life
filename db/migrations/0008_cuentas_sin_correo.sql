create or replace function app.list_accounts(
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
      and (p_before is null or (p.created_at, p.id) < (p_before, p_before_id))
    order by p.created_at desc, p.id desc
    limit least(greatest(p_limit, 1), 100);
end
$$;

create or replace function app.redeem_invitation(p_token_hash text) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user_id uuid := app.current_user_id();
  v_invitation app.invitations;
  v_status text;
  v_email text;
begin
  select p.status, u.email
  into v_status, v_email
  from app.profiles p join identity.users u on u.id = p.id
  where p.id = v_user_id
  for update of p;

  if not found then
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

create function app.create_account(
  p_first_names text,
  p_paternal_surname text,
  p_maternal_surname text,
  p_email text,
  p_role text
) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not app.is_admin() then
    raise exception 'not_allowed';
  end if;
  insert into identity.users (first_names, paternal_surname, maternal_surname, email)
  values (p_first_names, p_paternal_surname, p_maternal_surname, p_email)
  on conflict (email) do nothing
  returning id into v_id;
  if v_id is null then
    raise exception 'email_taken';
  end if;
  update app.profiles
  set status = 'active', role = p_role, approved_by = app.current_user_id(), approved_at = now()
  where id = v_id;
  return v_id;
end
$$;

revoke all on function app.create_account(text, text, text, text, text) from public;
grant execute on function app.create_account(text, text, text, text, text) to wol_member;
