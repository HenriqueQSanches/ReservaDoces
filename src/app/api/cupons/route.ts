import { z } from "zod";
import { buscarCupomAtivo, type Cupom } from "@/lib/cupons";

const esquema = z.object({ codigo: z.string().max(40), pedido: z.string().max(20).nullish() });

export type RespostaCupom = ({ ok: true } & Cupom) | { ok: false; motivo: "invalido" | "esgotado" | "erro" };

// A tela de resumo confere o cupom antes de mostrar o desconto. O valor cobrado é recalculado no pagamento.
// pedido: o pendente desta cliente, que não conta como uso do cupom
export async function POST(request: Request) {
  const corpo = esquema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return Response.json({ ok: false, motivo: "invalido" } satisfies RespostaCupom, { status: 400 });
  try {
    const achado = await buscarCupomAtivo(corpo.data.codigo, corpo.data.pedido ?? null);
    const resposta: RespostaCupom = achado.ok ? { ok: true, ...achado.cupom } : { ok: false, motivo: achado.motivo };
    return Response.json(resposta);
  } catch (e) {
    console.error("cupom: conferir", e);
    return Response.json({ ok: false, motivo: "erro" } satisfies RespostaCupom, { status: 500 });
  }
}
