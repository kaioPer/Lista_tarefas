begin;

create table if not exists public.user_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  brand_name text not null default 'Minha Lista' check (length(trim(brand_name)) between 1 and 60),
  logo_data_url text check (logo_data_url is null or (length(logo_data_url) <= 200000 and logo_data_url ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$')),
  colors jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
alter table public.user_preferences enable row level security;
drop policy if exists own_preferences on public.user_preferences;
create policy own_preferences on public.user_preferences for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.user_preferences from public, anon, authenticated;
grant select on public.user_preferences to authenticated;

create or replace function public.save_dashboard_preferences(p_brand_name text, p_logo_data_url text, p_colors jsonb)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Faça login para personalizar o dashboard.'; end if;
  if p_brand_name is null or length(trim(p_brand_name)) not between 1 and 60 then raise exception 'O nome deve ter de 1 a 60 caracteres.'; end if;
  if jsonb_typeof(p_colors) is distinct from 'object' then raise exception 'Paleta inválida.'; end if;
  if (select count(*) from jsonb_object_keys(p_colors)) <> 7 or exists (
    select 1 from jsonb_each_text(p_colors) color
    where color.key not in ('background','surface','column','border','text','muted','primary') or color.value is null or color.value !~ '^#[0-9a-fA-F]{6}$'
  ) then raise exception 'Informe as sete cores no formato hexadecimal #RRGGBB.'; end if;
  insert into public.user_preferences(user_id, brand_name, logo_data_url, colors)
  values (auth.uid(), trim(p_brand_name), nullif(p_logo_data_url,''), p_colors)
  on conflict (user_id) do update set brand_name=excluded.brand_name, logo_data_url=excluded.logo_data_url, colors=excluded.colors, updated_at=now();
end;
$$;
revoke all on function public.save_dashboard_preferences(text,text,jsonb) from public, anon;
grant execute on function public.save_dashboard_preferences(text,text,jsonb) to authenticated;
commit;
