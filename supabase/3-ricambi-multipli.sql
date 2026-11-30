-- PASSO 3 — piu ricambi nello stesso impegno (gia applicato al database)
alter table public.impegni add column if not exists pezzi jsonb not null default '[]'::jsonb;
update public.impegni
   set pezzi = jsonb_build_array(jsonb_build_object('pezzo', pezzo, 'qualita', coalesce(qualita,''), 'colore', coalesce(colore,'')))
 where pezzi = '[]'::jsonb and coalesce(pezzo,'') <> '';
