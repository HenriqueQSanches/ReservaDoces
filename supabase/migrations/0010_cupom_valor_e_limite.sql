-- Cupom em reais, até 100% e com limite de usos (pedido do Luiz, 18/11/2026).
-- Ele trocou panetone por serviço com algumas pessoas e quer que elas peçam pelo site:
-- cupom de 100% (não paga nada) ou de valor (ex.: R$ 250; se passar, paga a diferença).
-- Cada cupom tem porcentagem OU valor em reais, e o Luiz escolhe quantas vezes ele pode ser usado
-- (null = sem limite). Pedido que fica de graça é confirmado sem passar pelo Mercado Pago.

alter table public.cupons alter column percentual drop not null;
alter table public.cupons drop constraint cupons_percentual_check;
alter table public.cupons add constraint cupons_percentual_check check (percentual between 1 and 100);

alter table public.cupons
  add column valor_centavos integer check (valor_centavos between 100 and 10000000),
  add column limite_usos integer check (limite_usos >= 1);

-- Ou porcentagem, ou valor: nunca os dois, nunca nenhum
alter table public.cupons
  add constraint cupons_tipo_check check ((percentual is null) <> (valor_centavos is null));

-- Quantas vezes o cupom já foi usado: pedidos pagos, entregues ou a devolver, mais os pendentes
-- ainda dentro da validade (seguram o cupom enquanto a cliente paga). p_ignorar é o próprio pedido.
create function public.usos_do_cupom(p_codigo text, p_ignorar text)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer
  from public.pedidos
  where cupom_codigo = p_codigo
    and numero is distinct from p_ignorar
    and (status in ('pago', 'entregue', 'estornar') or (status = 'pendente' and expira_em > now()));
$$;

-- Grava o cupom no pedido se ele estiver ativo e ainda tiver uso livre.
-- Uma aplicação de cada vez por cupom: duas pessoas nunca pegam o último uso ao mesmo tempo.
-- Devolve 'ok', 'invalido' (não existe ou desligado) ou 'esgotado' (já usado o número de vezes permitido).
create function public.aplicar_cupom(p_numero text, p_codigo text, p_desconto integer, p_sinal integer)
returns text
language plpgsql
set search_path = ''
as $$
declare
  v_cupom public.cupons;
begin
  perform pg_advisory_xact_lock(hashtext('reserva-doces:cupom:' || p_codigo));

  select * into v_cupom from public.cupons where codigo = p_codigo and ativo;
  if not found then
    return 'invalido';
  end if;

  if v_cupom.limite_usos is not null and public.usos_do_cupom(p_codigo, p_numero) >= v_cupom.limite_usos then
    return 'esgotado';
  end if;

  update public.pedidos
  set cupom_codigo = p_codigo, desconto_centavos = p_desconto, sinal_centavos = p_sinal
  where numero = p_numero;
  return 'ok';
end;
$$;

revoke execute on function public.usos_do_cupom(text, text) from public, anon, authenticated;
revoke execute on function public.aplicar_cupom(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.usos_do_cupom(text, text) to service_role;
grant execute on function public.aplicar_cupom(text, text, integer, integer) to service_role;
