-- =====================================================================
-- PASSO 1 — da eseguire PRIMA di pubblicare la nuova versione dell'app.
-- Non blocca nulla: l'app attuale continua a funzionare.
-- Supabase > SQL Editor > New query > incolla tutto > Run
-- =====================================================================

-- 1) Tabella degli impegni ricambi
create table if not exists public.impegni (
  id              uuid primary key default gen_random_uuid(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  sede            text not null,
  data            date not null default current_date,
  tipo            text,                       -- iPhone / iPad / MacBook
  modello         text,
  codice          text,                       -- codice modello Apple, es. A2337
  pezzo           text not null,
  qualita         text,
  colore          text,
  cliente_nome    text,
  cliente_cognome text,
  cliente_cell    text,
  acconto         numeric(10,2) not null default 0,
  totale          numeric(10,2) not null default 0,
  note            text,
  stato           text not null default 'da_ordinare'
                  check (stato in ('da_ordinare','ordinato','arrivato','avvisato','chiuso')),
  storia          jsonb not null default '[]'::jsonb,
  creato_da       text default (auth.jwt() ->> 'email')
);

create index if not exists impegni_sede_created_idx on public.impegni (sede, created_at desc);

-- Solo gli utenti collegati (account negozi e amministratore) possono leggere e scrivere
alter table public.impegni enable row level security;
drop policy if exists "impegni: utenti collegati" on public.impegni;
create policy "impegni: utenti collegati" on public.impegni
  for all to authenticated using (true) with check (true);
revoke all on public.impegni from anon;
grant select, insert, update, delete on public.impegni to authenticated;

-- 2) Ordini iPhone: aggiunge l'accesso per gli utenti collegati.
--    Le regole pubbliche attuali restano attive fino al PASSO 2.
alter table public.ordini enable row level security;
drop policy if exists "ordini: utenti collegati" on public.ordini;
create policy "ordini: utenti collegati" on public.ordini
  for all to authenticated using (true) with check (true);
grant select, insert, update, delete on public.ordini to authenticated;
