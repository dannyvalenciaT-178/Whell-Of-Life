alter table identity.users
  add column privacy_version text,
  add column privacy_accepted_at timestamptz(3),
  add constraint users_privacy_accepted
    check ((privacy_version is null) = (privacy_accepted_at is null));

create function app.is_last_admin() returns boolean
language sql stable security definer set search_path = ''
as $$
  select app.is_admin() and not exists (
    select from app.profiles
    where id <> app.current_user_id() and is_admin and status = 'active'
  )
$$;

create function app.close_teams_without_coach() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_teams uuid[];
begin
  select array_agg(m.team_id) into v_teams
  from app.team_members m
  where m.user_id = old.id and m.role = 'coach' and not exists (
    select from app.team_members o
    where o.team_id = m.team_id and o.role = 'coach' and o.user_id <> old.id
  );
  if v_teams is not null then
    update app.teams set archived_at = coalesce(archived_at, now()) where id = any (v_teams);
    perform app.unshare_without_team(array(
      select distinct user_id from app.team_members
      where team_id = any (v_teams) and role = 'member'
    ));
  end if;
  return old;
end
$$;

create trigger close_teams_without_coach
before delete on app.profiles
for each row execute function app.close_teams_without_coach();

create function app.export_my_data() returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'cuenta', jsonb_build_object(
      'nombres', u.first_names,
      'apellidoPaterno', u.paternal_surname,
      'apellidoMaterno', u.maternal_surname,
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

revoke all on all functions in schema app from public;
grant execute on function app.is_last_admin(), app.export_my_data() to wol_member;
