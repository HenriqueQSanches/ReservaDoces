import { z } from "zod";
import { descontoDoCupom, sinalComCupom, valorDaOpcao } from "@/config/campanha";
import { buscarCupomAtivo, type Cupom } from "@/lib/cupons";
import { bancoDeDados } from "@/lib/supabase";
import { criarCobranca, pagamentoConfigurado } from "@/lib/mercadopago";

// A cliente escolhe quanto pagar agora; o valor sai do total gravado no pedido, nunca do navegador
// O cupom é aplicado aqui, no momento do pagamento: vale também para um pedido pendente reaproveitado
const esquema = z.object({
  opcao: z.enum(["sinal", "metade", "total"]).default("sinal"),
  cupom: z.string().max(40).nullish(),
});

export type RespostaPagamento =
  | { ok: true; url: string }
  | { ok: false; motivo: "nao_encontrado" | "expirado" | "ja_pago" | "cupom_invalido" | "cupom_esgotado" | "erro" };

const motivoDoCupom = (motivo: unknown): "cupom_esgotado" | "cupom_invalido" =>
  motivo === "esgotado" ? "cupom_esgotado" : "cupom_invalido";

// Gera o link de pagamento (sinal, metade ou tudo) para um pedido pendente e manda a cliente para o Mercado Pago.
// Se o cupom cobre o pedido inteiro, confirma sem pagamento e manda direto para a tela do pedido.
export async function POST(request: Request, ctx: RouteContext<"/api/pedidos/[numero]/pagamento">) {
  const { numero } = await ctx.params;
  const corpo = esquema.safeParse(await request.json().catch(() => ({})));
  if (!corpo.success) return resposta({ ok: false, motivo: "erro" }, 400);
  const { opcao, cupom: textoCupom } = corpo.data;
  const banco = bancoDeDados();

  const { data: pedido, error } = await banco
    .from("pedidos")
    .select("numero, nome, status, total_centavos, sinal_centavos, expira_em")
    .eq("numero", numero)
    .maybeSingle();

  if (error) {
    console.error("pagamento: ler pedido", error);
    return resposta({ ok: false, motivo: "erro" }, 500);
  }
  if (!pedido) return resposta({ ok: false, motivo: "nao_encontrado" }, 404);
  if (pedido.status === "pago" || pedido.status === "entregue") return resposta({ ok: false, motivo: "ja_pago" }, 409);
  if (pedido.status !== "pendente" || new Date(pedido.expira_em) < new Date())
    return resposta({ ok: false, motivo: "expirado" }, 409);

  // Cupom: confere se está ativo e com uso livre, e grava no pedido junto com o desconto e o sinal
  // (ou tira, se a cliente removeu). O próprio pedido não conta como uso.
  let cupom: Cupom | null = null;
  try {
    if (textoCupom) {
      const achado = await buscarCupomAtivo(textoCupom, numero);
      if (!achado.ok) return resposta({ ok: false, motivo: motivoDoCupom(achado.motivo) }, 400);
      cupom = achado.cupom;
    }
  } catch (e) {
    console.error("pagamento: conferir cupom", e);
    return resposta({ ok: false, motivo: "erro" }, 500);
  }
  const descontoCentavos = descontoDoCupom(pedido.total_centavos, cupom);
  const sinalCentavos = sinalComCupom(pedido.total_centavos, cupom);

  if (cupom) {
    // Trava por cupom no banco: duas pessoas nunca pegam o último uso ao mesmo tempo
    const { data: aplicado, error: erroCupom } = await banco.rpc("aplicar_cupom", {
      p_numero: numero,
      p_codigo: cupom.codigo,
      p_desconto: descontoCentavos,
      p_sinal: sinalCentavos,
    });
    if (erroCupom) {
      console.error("pagamento: gravar cupom", erroCupom);
      return resposta({ ok: false, motivo: "erro" }, 500);
    }
    if (aplicado !== "ok") return resposta({ ok: false, motivo: motivoDoCupom(aplicado) }, 400);
  } else {
    const { error: erroCupom } = await banco
      .from("pedidos")
      .update({ cupom_codigo: null, desconto_centavos: 0, sinal_centavos: sinalCentavos })
      .eq("numero", numero);
    if (erroCupom) {
      console.error("pagamento: tirar cupom", erroCupom);
      return resposta({ ok: false, motivo: "erro" }, 500);
    }
  }

  const valorCentavos = valorDaOpcao(opcao, pedido.total_centavos, cupom);

  // Cupom cobre tudo (100% ou vale maior que o pedido): confirma na hora, sem Mercado Pago
  if (valorCentavos === 0) {
    const { data: confirmado, error: erroConfirmar } = await banco.rpc("confirmar_pagamento", {
      p_numero: numero,
      p_pagamento_id: "cupom",
    });
    if (erroConfirmar || confirmado?.status !== "pago") {
      console.error("pagamento: confirmar pedido sem valor", erroConfirmar ?? confirmado);
      return resposta({ ok: false, motivo: "erro" }, 500);
    }
    await banco.from("pedidos").update({ pago_centavos: 0 }).eq("numero", numero);
    return resposta({ ok: true, url: `/pedido/${numero}` }, 200);
  }

  // Sem Mercado Pago configurado, só no desenvolvimento: confirma na hora para testar as telas
  if (!pagamentoConfigurado()) {
    if (process.env.NODE_ENV === "production") {
      console.error("pagamento: MP_ACCESS_TOKEN ausente em produção");
      return resposta({ ok: false, motivo: "erro" }, 500);
    }
    await banco.rpc("confirmar_pagamento", {
      p_numero: numero,
      p_pagamento_id: "simulado",
    });
    await banco.from("pedidos").update({ pago_centavos: valorCentavos }).eq("numero", numero);
    return resposta({ ok: true, url: `/pedido/${numero}` }, 200);
  }

  try {
    const { preferenciaId, url } = await criarCobranca({
      numero: pedido.numero,
      nome: pedido.nome,
      valorCentavos,
      opcao,
      expiraEm: new Date(pedido.expira_em).toISOString(),
    });
    await banco.from("pedidos").update({ mp_preferencia_id: preferenciaId }).eq("numero", numero);
    return resposta({ ok: true, url }, 200);
  } catch (e) {
    console.error("pagamento: criar cobrança", e);
    return resposta({ ok: false, motivo: "erro" }, 502);
  }
}

function resposta(corpo: RespostaPagamento, status: number) {
  return Response.json(corpo, { status });
}
