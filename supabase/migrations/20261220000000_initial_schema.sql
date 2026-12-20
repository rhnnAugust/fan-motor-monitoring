-- Single-device motor/fan console.
-- Human roles: admin/viewer. The `device` role is reserved for the ESP32's
-- dedicated Supabase Auth account and is never assignable from browser signup.

create type public.app_role as enum ('admin', 'viewer', 'device');
create type public.control_mode as enum ('manual', 'slow', 'fast', 'ultra');
create type public.command_status as enum ('pending', 'applied', 'expired', 'rejected');

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role public.app_role not null default 'viewer',
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.device_state (
  device_id text primary key check (device_id = 'motor-main'),
  motor_on boolean not null default false,
  motor_speed_pct smallint not null default 0 check (motor_speed_pct between 0 and 100),
  fan_on boolean not null default false,
  fan_speed_pct smallint not null default 0 check (fan_speed_pct between 0 and 100),
  temperature_c numeric(6, 2),
  humidity_pct numeric(5, 2) check (humidity_pct is null or humidity_pct between 0 and 100),
  vibration_value numeric(10, 4),
  vibration_unit text,
  applied_config_revision bigint not null default 0,
  received_at timestamptz not null default now()
);

create table public.device_config (
  device_id text primary key references public.device_state (device_id) on delete cascade,
  mode public.control_mode not null default 'manual',
  manual_fan_speed_pct smallint not null default 0 check (manual_fan_speed_pct between 0 and 100),
  manual_motor_speed_pct smallint not null default 0 check (manual_motor_speed_pct between 0 and 100),
  fan_enabled boolean not null default false,
  motor_enabled boolean not null default false,
  temperature_curve jsonb not null default '{"points":[{"temperature":30,"speed":0},{"temperature":45,"speed":35},{"temperature":60,"speed":70},{"temperature":75,"speed":100}]}'::jsonb,
  disconnect_behavior text not null default 'keep_last' check (disconnect_behavior = 'keep_last'),
  revision bigint not null default 1,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);

create table public.telemetry_history (
  id bigint generated always as identity primary key,
  device_id text not null references public.device_state (device_id) on delete cascade,
  temperature_c numeric(6, 2),
  humidity_pct numeric(5, 2) check (humidity_pct is null or humidity_pct between 0 and 100),
  vibration_value numeric(10, 4),
  vibration_unit text,
  fan_speed_pct smallint not null check (fan_speed_pct between 0 and 100),
  motor_speed_pct smallint not null check (motor_speed_pct between 0 and 100),
  sampled_at timestamptz not null default now()
);

create index telemetry_history_device_sampled_idx
  on public.telemetry_history (device_id, sampled_at desc);

create table public.device_commands (
  id uuid primary key default gen_random_uuid(),
  device_id text not null references public.device_state (device_id) on delete cascade,
  command jsonb not null,
  status public.command_status not null default 'pending',
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  applied_at timestamptz,
  check (expires_at > created_at)
);

create index device_commands_pending_idx
  on public.device_commands (device_id, created_at desc)
  where status = 'pending';

create or replace function public.has_app_role(required_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles p
    where p.user_id = (select auth.uid())
      and p.role = required_role
  );
$$;

revoke all on function public.has_app_role(public.app_role) from public;
grant execute on function public.has_app_role(public.app_role) to authenticated;

alter table public.profiles enable row level security;
alter table public.device_state enable row level security;
alter table public.device_config enable row level security;
alter table public.device_commands enable row level security;
alter table public.telemetry_history enable row level security;

grant select on public.profiles to authenticated;
grant select, insert, update on public.device_state to authenticated;
grant select, insert, update on public.device_config to authenticated;
grant select, insert on public.device_commands to authenticated;
grant update (status, applied_at) on public.device_commands to authenticated;
grant select, insert on public.telemetry_history to authenticated;

create policy "Users can read their own profile; admins can read all profiles"
  on public.profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.has_app_role('admin')));

create policy "Authenticated viewers can read current device state"
  on public.device_state for select to authenticated
  using ((select public.has_app_role('admin')) or (select public.has_app_role('viewer')));

create policy "ESP32 can insert device state"
  on public.device_state for insert to authenticated
  with check ((select public.has_app_role('device')));

create policy "ESP32 can update device state"
  on public.device_state for update to authenticated
  using ((select public.has_app_role('device')))
  with check ((select public.has_app_role('device')));

create policy "ESP32 can append sampled history"
  on public.telemetry_history for insert to authenticated
  with check ((select public.has_app_role('device')));

create policy "Signed-in users can read sampled history"
  on public.telemetry_history for select to authenticated
  using ((select public.has_app_role('admin')) or (select public.has_app_role('viewer')));

create policy "Signed-in users can read device configuration"
  on public.device_config for select to authenticated
  using (true);

create policy "Admins can create device configuration"
  on public.device_config for insert to authenticated
  with check ((select public.has_app_role('admin')));

create policy "Admins can update device configuration"
  on public.device_config for update to authenticated
  using ((select public.has_app_role('admin')))
  with check ((select public.has_app_role('admin')));

create policy "Admins and viewers can read command status"
  on public.device_commands for select to authenticated
  using ((select public.has_app_role('admin')) or (select public.has_app_role('viewer')));

create policy "Admins can create device commands"
  on public.device_commands for insert to authenticated
  with check ((select public.has_app_role('admin')));

create policy "ESP32 can acknowledge commands"
  on public.device_commands for update to authenticated
  using ((select public.has_app_role('device')))
  with check ((select public.has_app_role('device')));

insert into public.device_state (device_id)
values ('motor-main')
on conflict (device_id) do nothing;

insert into public.device_config (device_id)
values ('motor-main')
on conflict (device_id) do nothing;

-- Realtime updates are limited to the three UI-facing single-device tables.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'device_state'
  ) then
    alter publication supabase_realtime add table public.device_state;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'device_config'
  ) then
    alter publication supabase_realtime add table public.device_config;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'device_commands'
  ) then
    alter publication supabase_realtime add table public.device_commands;
  end if;
end;
$$;
