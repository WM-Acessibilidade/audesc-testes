begin;
create table public.audesc_perfis_usuarios (
 user_id uuid primary key references auth.users(id) on delete cascade,
 nome text not null check (char_length(btrim(nome)) between 1 and 150),
 telefone text check (telefone is null or telefone ~ '^\+[1-9][0-9]{6,14}$'),
 pais text not null default '' check (char_length(pais)<=100),
 unidade text not null default '' check (char_length(unidade)<=100),
 idioma text not null default 'pt' check (idioma in ('pt','en','es','fr','outro')),
 perfis text[] not null default '{}' check (cardinality(perfis) between 1 and 9 and perfis <@ array['roteirista','narrador','consultor','produtor','institucional','acessibilidade','ouvinte','pesquisa','outro']::text[]),
 outro_perfil text not null default '' check (char_length(outro_perfil)<=150 and (not ('outro'=any(perfis)) or char_length(btrim(outro_perfil))>0)),
 comunicacoes boolean not null default false,
 consentimento_at timestamptz,
 criado_at timestamptz not null default now(),
 atualizado_at timestamptz not null default now()
);
alter table public.audesc_perfis_usuarios enable row level security;
revoke all on public.audesc_perfis_usuarios from public,anon,authenticated;
grant select on public.audesc_perfis_usuarios to authenticated;
grant insert (user_id,nome,telefone,pais,unidade,idioma,perfis,outro_perfil,comunicacoes) on public.audesc_perfis_usuarios to authenticated;
grant update (nome,telefone,pais,unidade,idioma,perfis,outro_perfil,comunicacoes) on public.audesc_perfis_usuarios to authenticated;
grant all on public.audesc_perfis_usuarios to service_role;
create policy audesc_perfil_proprio_select on public.audesc_perfis_usuarios for select to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create policy audesc_perfil_proprio_insert on public.audesc_perfis_usuarios for insert to authenticated with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create policy audesc_perfil_proprio_update on public.audesc_perfis_usuarios for update to authenticated using ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false') with check ((select auth.uid())=user_id and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create function public.audesc_perfil_atualizar_datas() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 new.atualizado_at=now();
 if tg_op='INSERT' then
  new.consentimento_at=case when new.comunicacoes then now() else null end;
 elsif new.comunicacoes is distinct from old.comunicacoes then
  new.consentimento_at=now();
 end if;
 return new;
end;
$$;
revoke execute on function public.audesc_perfil_atualizar_datas() from public,anon,authenticated;
create trigger audesc_perfil_datas before insert or update on public.audesc_perfis_usuarios for each row execute function public.audesc_perfil_atualizar_datas();
commit;