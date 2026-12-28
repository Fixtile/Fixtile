-- FixTile: run once in Supabase > SQL Editor
create table public.admins(user_id uuid primary key references auth.users on delete cascade);
alter table public.admins enable row level security; -- no policies: not readable from the web
create function public.is_admin() returns boolean language sql stable security definer set search_path=''
as $$ select exists(select 1 from public.admins where user_id=(select auth.uid())) $$;

create table public.categories(
  slug text primary key check (slug ~ '^[a-z0-9-]{1,30}$' and slug<>'mixed'),
  name text not null check (length(name) between 1 and 30),
  icon text not null default '🖼️' check (length(icon)<=8),
  position int not null default 100);
insert into public.categories values ('cars','Supercars','🏎️',1),('animals','Animals','🦊',2),('nature','Nature','🏞️',3),
 ('anime','Anime-style','✨',4),('space','Space','🪐',5),('architecture','Architecture','🏛️',6),('technology','Technology','💻',7);
-- "Mixed" is not stored: in the game it means all categories.

create table public.images(
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(title) between 1 and 80),
  category text not null references public.categories(slug),
  url text not null, thumb_url text not null,
  path text not null, thumb_path text not null,
  width int not null check (width>0), height int not null check (height>0),
  published boolean not null default false,
  created_at timestamptz not null default now());

alter table public.categories enable row level security;
alter table public.images enable row level security;
grant select on public.categories, public.images to anon, authenticated;
grant insert, update, delete on public.categories, public.images to authenticated;
revoke all on public.admins from anon, authenticated;

create policy "read categories" on public.categories for select using (true);
create policy "admin categories" on public.categories for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "read published" on public.images for select using (published);
create policy "admin images" on public.images for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Storage bucket: public reading, admin-only writing
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('fixtile','fixtile',true,10485760,array['image/jpeg','image/png','image/webp']);
create policy "fixtile admin files" on storage.objects for all to authenticated
using (bucket_id='fixtile' and public.is_admin()) with check (bucket_id='fixtile' and public.is_admin());
