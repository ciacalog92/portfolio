-- PASSO 5 — codici magazzino dei prodotti (gia applicato al database)
-- Un codice per ogni prodotto (modello + ricambio/accessorio), condiviso da tutti i negozi.
create table if not exists public.codici_magazzino (
  id            uuid primary key default gen_random_uuid(),
  tipo          text,
  modello       text not null,
  pezzo         text not null,
  codice        text not null,
  aggiornato_da text default (auth.jwt() ->> 'email'),
  updated_at    timestamptz not null default now(),
  unique (modello, pezzo)
);
create index if not exists codici_magazzino_codice_idx on public.codici_magazzino (upper(codice));
alter table public.codici_magazzino enable row level security;
drop policy if exists "codici: utenti autorizzati" on public.codici_magazzino;
create policy "codici: utenti autorizzati" on public.codici_magazzino
  for all to authenticated using (public.ig_ruolo() in ('negozio','admin')) with check (public.ig_ruolo() in ('negozio','admin'));
revoke all on public.codici_magazzino from anon;
grant select, insert, update, delete on public.codici_magazzino to authenticated;
