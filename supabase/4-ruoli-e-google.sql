-- PASSO 4 — ruoli utenti e accesso con Google (gia applicato al database)
-- L'accesso ai dati richiede un ruolo in app_metadata.role: 'negozio' o 'admin'.
-- Chi entra con Google per la prima volta non ha ruolo: lo assegna l'amministratore dal pannello.
create or replace function public.ig_ruolo()
returns text language sql stable security definer set search_path = ''
as $$ select coalesce((select raw_app_meta_data->>'role' from auth.users where id = auth.uid()), '') $$;
revoke all on function public.ig_ruolo() from public, anon;
grant execute on function public.ig_ruolo() to authenticated;

update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"negozio"}' where email = 'negozi@igroupsrl.it';
update auth.users set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'   where email = 'admin@igroupsrl.it';

drop policy if exists "impegni: utenti collegati" on public.impegni;
drop policy if exists "impegni: utenti autorizzati" on public.impegni;
create policy "impegni: utenti autorizzati" on public.impegni
  for all to authenticated using (public.ig_ruolo() in ('negozio','admin')) with check (public.ig_ruolo() in ('negozio','admin'));
drop policy if exists "ordini: utenti collegati" on public.ordini;
drop policy if exists "ordini: utenti autorizzati" on public.ordini;
create policy "ordini: utenti autorizzati" on public.ordini
  for all to authenticated using (public.ig_ruolo() in ('negozio','admin')) with check (public.ig_ruolo() in ('negozio','admin'));

-- ig_utenti() e ig_set_ruolo(uuid, text): elenco e cambio ruolo, solo per l'amministratore
-- (vedi migrazione "ruoli_utenti_e_gestione_accessi" nel progetto Supabase)

-- Eliminazione account (solo amministratore; non se stesso; resta almeno un amministratore)
-- (migrazione "elimina_utente": funzione public.ig_elimina_utente(uuid))
