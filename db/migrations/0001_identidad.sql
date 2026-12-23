create schema identity;
create schema app;

do $$
begin
  if not exists (select from pg_roles where rolname = 'wol_member') then
    create role wol_member nologin noinherit;
  end if;
  if not exists (select from pg_roles where rolname = 'wol_server') then
    create role wol_server nologin noinherit;
  end if;
end
$$;

grant wol_member to wol_server;

create table identity.users (
  id uuid primary key default gen_random_uuid(),
  first_names text not null,
  paternal_surname text,
  maternal_surname text,
  email text not null unique,
  email_verified boolean not null default false,
  image text,
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now(),
  constraint users_email_lowercase check (email = lower(email)),
  constraint users_first_names check (length(btrim(first_names)) between 1 and 80),
  constraint users_surname_required check (
    length(btrim(coalesce(paternal_surname, ''))) > 0
    or length(btrim(coalesce(maternal_surname, ''))) > 0
  ),
  constraint users_surname_length check (
    length(coalesce(paternal_surname, '')) <= 60
    and length(coalesce(maternal_surname, '')) <= 60
  )
);

create table identity.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.users (id) on delete cascade,
  token text not null unique,
  expires_at timestamptz(3) not null,
  ip_address text,
  user_agent text,
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now()
);

create index sessions_user_id on identity.sessions (user_id);

create table identity.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references identity.users (id) on delete cascade,
  account_id text not null,
  provider_id text not null,
  password text,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz(3),
  refresh_token_expires_at timestamptz(3),
  scope text,
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now(),
  unique (provider_id, account_id)
);

create index accounts_user_id on identity.accounts (user_id);

create table identity.verifications (
  id uuid primary key default gen_random_uuid(),
  identifier text not null,
  value text not null,
  expires_at timestamptz(3) not null,
  created_at timestamptz(3) not null default now(),
  updated_at timestamptz(3) not null default now()
);

create index verifications_identifier on identity.verifications (identifier);

create table identity.rate_limits (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  count integer not null,
  last_request bigint not null
);

grant usage on schema identity to wol_server;
grant select, insert, update, delete on all tables in schema identity to wol_server;
