alter table identity.users
  add column national_id text,
  add constraint users_national_id_key unique (national_id),
  add constraint users_national_id_format
    check (national_id ~ '^(E-)?[0-9]{4,12}(-[0-9A-Z]{1,2})?$');

drop function app.list_accounts(text, timestamptz, uuid, integer);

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
  national_id text,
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
    select p.id, u.first_names, u.paternal_surname, u.maternal_surname, u.national_id, u.email,
           p.role, p.is_admin, p.status, p.invitation_id is not null, p.created_at::timestamptz
    from app.profiles p
    join identity.users u on u.id = p.id
    where p.status = p_status
      and (p_before is null or (p.created_at, p.id) < (p_before, p_before_id))
    order by p.created_at desc, p.id desc
    limit least(greatest(p_limit, 1), 100);
end
$$;

drop function app.create_account(text, text, text, text, text);

create function app.create_account(
  p_first_names text,
  p_paternal_surname text,
  p_maternal_surname text,
  p_national_id text,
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
  insert into identity.users (first_names, paternal_surname, maternal_surname, national_id, email)
  values (p_first_names, p_paternal_surname, p_maternal_surname, p_national_id, p_email)
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    if exists (select from identity.users where email = p_email) then
      raise exception 'email_taken';
    end if;
    raise exception 'national_id_taken';
  end if;
  update app.profiles
  set status = 'active', role = p_role, approved_by = app.current_user_id(), approved_at = now()
  where id = v_id;
  return v_id;
end
$$;

create or replace function app.export_my_data() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'cuenta', jsonb_build_object(
      'nombres', u.first_names,
      'apellidoPaterno', u.paternal_surname,
      'apellidoMaterno', u.maternal_surname,
      'carnet', u.national_id,
      'correo', u.email,
      'zonaHoraria', p.timezone,
      'estado', p.status,
      'rol', p.role,
      'creada', u.created_at,
      'avisoDePrivacidad', u.privacy_version,
      'avisoAceptado', u.privacy_accepted_at
    ),
    'ruedas', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'fecha', w.taken_at,
          'estado', case w.status when 'draft' then 'borrador' else 'guardada' end,
          'compartida', w.visibility = 'team',
          'titulo', w.title,
          'reflexion', w.reflection,
          'puntajes', (
            select coalesce(jsonb_agg(
              jsonb_build_object(
                'area', a.name,
                'actual', s.current_score,
                'deseado', s.desired_score,
                'meta', s.goal_score,
                'nota', s.note
              ) order by a.position
            ), '[]'::jsonb)
            from app.wheel_scores s join app.areas a on a.id = s.area_id
            where s.wheel_id = w.id
          ),
          'comentarios', (
            select coalesce(jsonb_agg(
              jsonb_build_object('fecha', c.created_at, 'area', a.name, 'texto', c.body)
              order by c.created_at, c.id
            ), '[]'::jsonb)
            from app.comments c left join app.areas a on a.id = c.area_id
            where c.wheel_id = w.id
          )
        ) order by w.created_at, w.id
      ), '[]'::jsonb)
      from app.wheels w where w.user_id = u.id
    ),
    'planes', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'area', a.name,
          'creado', l.created_at,
          'cerrado', l.archived_at,
          'compartido', l.visibility = 'team',
          'vision', l.vision,
          'nota', l.note,
          'actividades', (
            select coalesce(jsonb_agg(
              jsonb_build_object(
                'titulo', t.title,
                'fechaLimite', t.due_date,
                'estado', case t.status
                  when 'pending' then 'pendiente' when 'doing' then 'en curso' else 'hecha' end,
                'metas', (
                  select coalesce(jsonb_agg(
                    jsonb_build_object(
                      'titulo', g.title,
                      'unidad', g.metric_unit,
                      'medicion', case g.tracking_mode
                        when 'sum' then 'sumar' else 'llegar a un valor' end,
                      'valorInicial', g.start_value,
                      'objetivo', g.target_value,
                      'frecuencia', case g.cadence
                        when 'daily' then 'diaria' when 'weekly' then 'semanal'
                        when 'monthly' then 'mensual' else 'una vez' end,
                      'desde', g.start_date,
                      'hasta', g.end_date,
                      'avances', (
                        select coalesce(jsonb_agg(
                          jsonb_build_object('fecha', r.logged_on, 'valor', r.value, 'nota', r.note)
                          order by r.logged_on, r.created_at, r.id
                        ), '[]'::jsonb)
                        from app.progress_logs r where r.goal_id = g.id
                      )
                    ) order by g.created_at, g.id
                  ), '[]'::jsonb)
                  from app.goals g where g.activity_id = t.id
                )
              ) order by t.position
            ), '[]'::jsonb)
            from app.activities t where t.area_plan_id = l.id
          ),
          'comentarios', (
            select coalesce(jsonb_agg(
              jsonb_build_object('fecha', c.created_at, 'texto', c.body)
              order by c.created_at, c.id
            ), '[]'::jsonb)
            from app.comments c where c.area_plan_id = l.id
          )
        ) order by l.created_at, l.id
      ), '[]'::jsonb)
      from app.area_plans l join app.areas a on a.id = l.area_id
      where l.user_id = u.id
    ),
    'equipos', (
      select coalesce(jsonb_agg(
        jsonb_build_object(
          'nombre', t.name,
          'rol', case m.role when 'coach' then 'coach' else 'integrante' end,
          'desde', m.joined_at
        ) order by m.joined_at, t.id
      ), '[]'::jsonb)
      from app.team_members m join app.teams t on t.id = m.team_id
      where m.user_id = u.id
    ),
    'comentariosEscritos', (
      select coalesce(jsonb_agg(
        jsonb_build_object('fecha', c.created_at, 'texto', c.body) order by c.created_at, c.id
      ), '[]'::jsonb)
      from app.comments c where c.author_id = u.id
    )
  )
  from identity.users u join app.profiles p on p.id = u.id
  where u.id = app.current_user_id()
$$;

revoke all on function
  app.list_accounts(text, timestamptz, uuid, integer),
  app.create_account(text, text, text, text, text, text)
from public;
grant execute on function
  app.list_accounts(text, timestamptz, uuid, integer),
  app.create_account(text, text, text, text, text, text)
to wol_member;
