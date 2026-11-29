-- De onde veio a cliente (pedido do Luiz, 27/11/2026).
-- O Luiz manda um link diferente para cada lugar (bio do Instagram, stories, WhatsApp, parceiro...),
-- por exemplo /?origem=instagram-bio. O site guarda a origem no navegador e grava no pedido.
-- Sem link especial, o site tenta adivinhar (navegador do Instagram, Facebook, TikTok, Google): origem_certa = false.
-- Pedidos anteriores ficam com origem nula ("não informada").

alter table public.pedidos
  add column origem text check (origem is null or origem ~ '^[a-z0-9-]{1,40}$'),
  add column origem_certa boolean;

-- Links que aparecem prontos no painel. O Luiz cria outros (um por parceiro, por exemplo).
-- Um link que não está aqui continua funcionando: o pedido grava a origem do mesmo jeito.
create table public.origens (
  slug text primary key check (slug ~ '^[a-z0-9-]{1,40}$'),
  nome text not null check (length(nome) between 1 and 60),
  criado_em timestamptz not null default now()
);

alter table public.origens enable row level security;
revoke all on table public.origens from anon, authenticated;
grant select, insert, delete on table public.origens to service_role;

insert into public.origens (slug, nome, criado_em) values
  ('instagram-bio', 'Instagram: link da bio', now() - interval '9 seconds'),
  ('instagram-story', 'Instagram: stories', now() - interval '8 seconds'),
  ('instagram-direct', 'Instagram: direct', now() - interval '7 seconds'),
  ('whatsapp', 'WhatsApp', now() - interval '6 seconds'),
  ('whatsapp-grupo', 'Grupos de WhatsApp', now() - interval '5 seconds'),
  ('facebook', 'Facebook', now() - interval '4 seconds'),
  ('google', 'Google (perfil e Maps)', now() - interval '3 seconds'),
  ('panfleto', 'Panfleto ou QR code', now() - interval '2 seconds');

-- Cliques de cada link (29/11/2026): quantas vezes o link especial foi aberto, por dia.
-- Conta uma vez por visita (o site não repete ao recarregar a página). Prévia de link do WhatsApp e do
-- Instagram não conta, porque a contagem só acontece quando a página abre de verdade no navegador.
create table public.origem_cliques (
  origem text not null check (origem ~ '^[a-z0-9-]{1,40}$'),
  dia date not null,
  cliques integer not null default 0,
  primary key (origem, dia)
);

alter table public.origem_cliques enable row level security;
revoke all on table public.origem_cliques from anon, authenticated;
grant select on table public.origem_cliques to service_role;

create function public.contar_clique(p_origem text)
returns void
language sql
security definer
set search_path = public
as $$
  insert into public.origem_cliques (origem, dia, cliques)
  values (p_origem, (now() at time zone 'America/Sao_Paulo')::date, 1)
  on conflict (origem, dia) do update set cliques = public.origem_cliques.cliques + 1;
$$;

revoke all on function public.contar_clique(text) from public, anon, authenticated;
grant execute on function public.contar_clique(text) to service_role;
