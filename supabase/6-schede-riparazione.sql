-- PASSO 6 — schede di riparazione clienti (gia applicato al database)
-- Una scheda per ogni dispositivo lasciato in negozio: dati cliente, difetto, preventivo,
-- firma di accettazione e stato della lavorazione con la sua storia.
create table if not exists public.riparazioni (
  id               uuid primary key default gen_random_uuid(),
  numero           bigint generated always as identity,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  sede             text not null,
  cliente_nome     text,
  cliente_cognome  text not null,
  cliente_cell     text,
  cliente_email    text,
  tipo             text,                 -- iPhone / iPad / Mac / Altro
  modello          text,
  codice           text,                 -- codice modello Apple, es. A2337
  seriale          text,                 -- IMEI o numero di serie
  colore           text,
  codice_sblocco   text,
  accessori        text,                 -- cosa ha lasciato il cliente (cover, cavo...)
  condizioni       text,                 -- stato estetico all'accettazione
  difetto          text not null,
  preventivo       numeric(10,2) not null default 0,
  acconto          numeric(10,2) not null default 0,
  consegna_prevista date,
  note             text,
  firma            text,                 -- firma del cliente (immagine PNG in base64), facoltativa
  stato            text not null default 'accettata'
                   check (stato in ('accettata','diagnosi','attesa_ricambi','in_lavorazione','pronta','consegnata','non_riparabile','annullata')),
  storia           jsonb not null default '[]'::jsonb,
  creato_da        text default (auth.jwt() ->> 'email')
);
create index if not exists riparazioni_sede_created_idx on public.riparazioni (sede, created_at desc);
alter table public.riparazioni enable row level security;
drop policy if exists "riparazioni: utenti autorizzati" on public.riparazioni;
create policy "riparazioni: utenti autorizzati" on public.riparazioni
  for all to authenticated using (public.ig_ruolo() in ('negozio','admin')) with check (public.ig_ruolo() in ('negozio','admin'));
revoke all on public.riparazioni from anon;
grant select, insert, update, delete on public.riparazioni to authenticated;
