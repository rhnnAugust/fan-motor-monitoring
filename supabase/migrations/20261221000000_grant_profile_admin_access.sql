-- The admin API uses the server-only service_role client to create Auth users
-- and their matching application profiles. RLS bypass does not replace SQL grants.
grant select, insert, update, delete on public.profiles to service_role;
