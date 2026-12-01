-- Félonia : comptes joueurs, sauvegardes, suivi des parties et espace admin.
-- À coller une seule fois dans Supabase : SQL Editor → New query → Run.
-- Le script peut être relancé sans danger (il ne supprime aucune donnée).

-- 1. Profils joueurs ---------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null unique check (char_length(pseudo) between 2 and 24),
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

-- Crée le profil automatiquement à l'inscription (pseudo choisi dans le formulaire).
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  wanted text := coalesce(nullif(trim(new.raw_user_meta_data ->> 'pseudo'), ''), split_part(new.email, '@', 1));
  final text := left(wanted, 24);
begin
  if char_length(final) < 2 then final := 'joueur'; end if;
  if exists (select 1 from public.profiles where pseudo = final) then
    final := left(final, 19) || '-' || substr(md5(new.id::text), 1, 4);
  end if;
  insert into public.profiles (id, pseudo) values (new.id, final);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Vrai si le joueur connecté est administrateur.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false);
$$;

-- 2. Sauvegarde de la partie en cours (une par joueur) -------------------------
create table if not exists public.saves (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

-- 3. Historique des parties --------------------------------------------------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  power text not null,
  difficulty text not null,
  end_year int not null,
  year int not null default 1901,
  cities int not null default 0,
  result text not null default 'en_cours' check (result in ('en_cours', 'victoire', 'defaite', 'abandon')),
  started_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists games_user_idx on public.games (user_id);
create index if not exists games_started_idx on public.games (started_at desc);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$ begin new.updated_at := now(); return new; end $$;
drop trigger if exists games_touch on public.games;
create trigger games_touch before update on public.games for each row execute function public.touch_updated_at();
drop trigger if exists saves_touch on public.saves;
create trigger saves_touch before update on public.saves for each row execute function public.touch_updated_at();

-- 4. Sécurité : chacun ne voit et ne modifie que ses propres données ------------
alter table public.profiles enable row level security;
alter table public.saves enable row level security;
alter table public.games enable row level security;

drop policy if exists "profil : lecture" on public.profiles;
create policy "profil : lecture" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profil : modification" on public.profiles;
create policy "profil : modification" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- Un joueur ne peut changer que son pseudo et sa date de passage, jamais is_admin.
revoke update on public.profiles from anon, authenticated;
grant update (pseudo, last_seen) on public.profiles to authenticated;

drop policy if exists "sauvegarde : tout sur la sienne" on public.saves;
create policy "sauvegarde : tout sur la sienne" on public.saves for all using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "parties : lecture" on public.games;
create policy "parties : lecture" on public.games for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "parties : création" on public.games;
create policy "parties : création" on public.games for insert with check (user_id = auth.uid());
drop policy if exists "parties : mise à jour" on public.games;
create policy "parties : mise à jour" on public.games for update using (user_id = auth.uid()) with check (user_id = auth.uid());

-- 5. Classement public (pseudos et victoires uniquement) ------------------------
create or replace function public.leaderboard()
returns table (pseudo text, victoires bigint, parties bigint)
language sql stable security definer set search_path = public as $$
  select p.pseudo,
         count(*) filter (where g.result = 'victoire') as victoires,
         count(g.id) filter (where g.result <> 'en_cours') as parties
  from public.profiles p join public.games g on g.user_id = p.id
  group by p.pseudo
  having count(g.id) filter (where g.result <> 'en_cours') > 0
  order by victoires desc, parties asc, p.pseudo
  limit 20;
$$;

-- 6. Tableau de bord admin --------------------------------------------------------
create or replace function public.admin_overview()
returns json language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Accès réservé à l''administrateur'; end if;
  return json_build_object(
    'joueurs', (select count(*) from public.profiles),
    'nouveaux_7j', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'actifs_7j', (select count(*) from public.profiles where last_seen > now() - interval '7 days'),
    'actifs_24h', (select count(*) from public.profiles where last_seen > now() - interval '24 hours'),
    'parties', (select count(*) from public.games),
    'en_cours', (select count(*) from public.games where result = 'en_cours'),
    'terminees', (select count(*) from public.games where result in ('victoire', 'defaite')),
    'victoires', (select count(*) from public.games where result = 'victoire'),
    'puissances', (select coalesce(json_agg(x order by x.parties desc), '[]'::json) from (
        select power, count(*) as parties,
               count(*) filter (where result = 'victoire') as victoires,
               count(*) filter (where result in ('victoire', 'defaite')) as terminees
        from public.games group by power) x),
    'activite', (select coalesce(json_agg(x order by x.jour), '[]'::json) from (
        select d::date as jour,
               (select count(*) from public.games g where g.started_at::date = d::date) as parties,
               (select count(*) from public.profiles p where p.created_at::date = d::date) as inscriptions
        from generate_series(current_date - 13, current_date, interval '1 day') d) x)
  );
end $$;

create or replace function public.admin_players()
returns table (pseudo text, email text, inscrit timestamptz, vu timestamptz, parties bigint, victoires bigint, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Accès réservé à l''administrateur'; end if;
  return query
    select p.pseudo, u.email::text, p.created_at, p.last_seen,
           count(g.id), count(g.id) filter (where g.result = 'victoire'), p.is_admin
    from public.profiles p
    join auth.users u on u.id = p.id
    left join public.games g on g.user_id = p.id
    group by p.id, u.email
    order by p.last_seen desc;
end $$;

create or replace function public.admin_games(max_rows int default 50)
returns table (pseudo text, power text, difficulty text, year int, cities int, result text, started_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Accès réservé à l''administrateur'; end if;
  return query
    select p.pseudo, g.power, g.difficulty, g.year, g.cities, g.result, g.started_at, g.updated_at
    from public.games g join public.profiles p on p.id = g.user_id
    order by g.updated_at desc
    limit least(max_rows, 500);
end $$;

-- Seules ces fonctions sont appelables depuis le site.
revoke execute on function public.admin_overview() from public, anon;
revoke execute on function public.admin_players() from public, anon;
revoke execute on function public.admin_games(int) from public, anon;
grant execute on function public.admin_overview() to authenticated;
grant execute on function public.admin_players() to authenticated;
grant execute on function public.admin_games(int) to authenticated;
grant execute on function public.leaderboard() to anon, authenticated;

-- 7. Devenir administrateur ---------------------------------------------------------
-- Après avoir créé ton compte dans le jeu, remplace ton e-mail ci-dessous et exécute
-- uniquement cette ligne (sélectionne-la puis Run) :
-- update public.profiles set is_admin = true where id = (select id from auth.users where email = 'ton.email@exemple.fr');
