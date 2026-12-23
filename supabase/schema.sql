-- Schéma de l'app Suivi volley.
-- À coller une fois dans Supabase : SQL Editor > New query > Run.

-- Une ligne par saisie : un type, une date, et les valeurs en JSON.
-- Le type 'reglages' n'a qu'une ligne (date fixe 2000-01-01) : profil et liste de préparation.
create table if not exists public.entrees (
  user_id  uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  type     text        not null check (type in ('poids', 'tours', 'bilan', 'seance', 'reglages')),
  d        date        not null,
  donnees  jsonb       not null default '{}'::jsonb,
  -- Suppression douce : la ligne reste pour que les autres appareils apprennent la suppression.
  supprime boolean     not null default false,
  maj      timestamptz not null default now(),
  primary key (user_id, type, d)
);

alter table public.entrees enable row level security;

-- Chaque utilisateur connecté ne voit et ne modifie que ses propres lignes.
drop policy if exists "ses propres lignes" on public.entrees;
create policy "ses propres lignes" on public.entrees
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Droits d'accès par l'API : uniquement pour les utilisateurs connectés, rien pour les anonymes.
revoke all on public.entrees from anon;
grant select, insert, update, delete on public.entrees to authenticated;

-- ---------- Ajout Fitbit ----------

-- Nouveau type 'fitbit' : une ligne par jour avec pas, sommeil et fréquence cardiaque au repos.
alter table public.entrees drop constraint if exists entrees_type_check;
alter table public.entrees add constraint entrees_type_check
  check (type in ('poids', 'tours', 'bilan', 'seance', 'reglages', 'fitbit'));

-- Autorisation Google de chaque utilisateur, lue par la fonction serveur "fitbit".
create table if not exists public.jetons_google (
  user_id       uuid        primary key default auth.uid() references auth.users (id) on delete cascade,
  refresh_token text        not null,
  maj           timestamptz not null default now()
);

alter table public.jetons_google enable row level security;

drop policy if exists "son propre jeton" on public.jetons_google;
create policy "son propre jeton" on public.jetons_google
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

revoke all on public.jetons_google from anon;
grant select, insert, update, delete on public.jetons_google to authenticated;
