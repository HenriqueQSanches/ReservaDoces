import "server-only";
import { z } from "zod";
import { normalizarCupom, type RegraCupom } from "@/config/campanha";
import { bancoDeDados } from "@/lib/supabase";

// mensagem: texto da tela de resumo com {nome} no lugar do primeiro nome (null = só o aviso de aplicado)
// Mensagem opcional da tela de resumo, escrita no painel; vazia vira null
export const esquemaMensagem = z
  .string()
  .trim()
  .max(200)
  .transform((t) => t || null)
  .nullish();

// Porcentagem (1 a 100) ou valor em reais, nunca os dois (18/11/2026)
export const esquemaRegra = z.union([
  z.object({ percentual: z.number().int().min(1).max(100), valor_centavos: z.null().default(null) }),
  z.object({ percentual: z.null().default(null), valor_centavos: z.number().int().min(100).max(10_000_000) }),
]);

// Quantas vezes pode ser usado: null = sem limite
export const esquemaLimite = z.number().int().min(1).max(10_000).nullable();

export type Cupom = RegraCupom & { codigo: string; mensagem: string | null };

// Cupom ativo com esse código e com uso livre. Quem confere se a pessoa tinha direito é o Luiz, na cobrança final.
// numeroDoPedido: o próprio pedido não conta como uso (a cliente pode voltar e pagar de novo).
export async function buscarCupomAtivo(
  texto: string,
  numeroDoPedido: string | null = null,
): Promise<{ ok: true; cupom: Cupom } | { ok: false; motivo: "invalido" | "esgotado" }> {
  const codigo = normalizarCupom(texto);
  if (!/^[A-Z0-9]{3,20}$/.test(codigo)) return { ok: false, motivo: "invalido" };
  const banco = bancoDeDados();
  const { data, error } = await banco
    .from("cupons")
    .select("codigo, percentual, valor_centavos, limite_usos, mensagem")
    .eq("codigo", codigo)
    .eq("ativo", true)
    .maybeSingle();
  if (error) throw error;
  if (!data) return { ok: false, motivo: "invalido" };

  if (data.limite_usos != null) {
    const { data: usos, error: erroUsos } = await banco.rpc("usos_do_cupom", {
      p_codigo: codigo,
      p_ignorar: numeroDoPedido,
    });
    if (erroUsos) throw erroUsos;
    if ((usos as number) >= data.limite_usos) return { ok: false, motivo: "esgotado" };
  }

  return {
    ok: true,
    cupom: { codigo: data.codigo, percentual: data.percentual, valor_centavos: data.valor_centavos, mensagem: data.mensagem },
  };
}
