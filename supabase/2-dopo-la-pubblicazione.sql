-- =====================================================================
-- PASSO 2 — da eseguire DOPO aver pubblicato la nuova app e aver
-- verificato che l'accesso con utente e password funziona.
-- Chiude l'accesso pubblico agli ordini: senza login non si legge,
-- non si scrive e non si cancella più niente.
-- Supabase > SQL Editor > New query > incolla tutto > Run
-- =====================================================================

do $$
declare p record;
begin
  for p in
    select policyname from pg_policies
    where schemaname = 'public' and tablename = 'ordini'
      and policyname <> 'ordini: utenti collegati'
  loop
    execute format('drop policy %I on public.ordini', p.policyname);
  end loop;
end $$;

revoke all on public.ordini from anon;

-- Controllo: deve restare una sola regola, "ordini: utenti collegati"
select tablename, policyname, roles from pg_policies
where schemaname = 'public' and tablename in ('ordini', 'impegni');
