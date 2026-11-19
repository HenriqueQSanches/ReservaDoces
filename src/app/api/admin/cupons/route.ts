import { z } from "zod";
import { normalizarCupom } from "@/config/campanha";
import { exigirAdmin } from "@/lib/admin";
import { bancoDeDados } from "@/lib/supabase";
import { esquemaLimite, esquemaMensagem, esquemaRegra } from "@/lib/cupons";

export type CupomAdmin = {
  codigo: string;
  // Um dos dois: porcentagem (1 a 100) ou valor em reais
  percentual: number | null;
  valor_centavos: number | null;
  // Quantas vezes pode ser usado (null = sem limite)
  limite_usos: number | null;
  ativo: boolean;
  mensagem: string | null;
  criado_em: string;
};


export async function GET() {
  const acesso = await exigirAdmin();
  if ("erro" in acesso) return acesso.erro;
  const { data, error } = await bancoDeDados().from("cupons").select("*").order("criado_em");
  if (error) return falha("listar cupons", error);
  return Response.json({ cupons: data as CupomAdmin[] }, { headers: { "Cache-Control": "no-store" } });
}

// O Luiz cria um código novo: VIP10 com 10%, PERMUTAJOAO com R$ 250 para usar uma vez, AMIGO100 com 100% etc.
const esquema = z
  .object({
    codigo: z.string().transform(normalizarCupom).pipe(z.string().regex(/^[A-Z0-9]{3,20}$/)),
    limite_usos: esquemaLimite,
    mensagem: esquemaMensagem,
  })
  .and(esquemaRegra);

export async function POST(request: Request) {
  const acesso = await exigirAdmin();
  if ("erro" in acesso) return acesso.erro;
  const corpo = esquema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return Response.json({ erro: "invalido" }, { status: 400 });
  const novo: Record<string, unknown> = { ...corpo.data };
  const { error } = await bancoDeDados().from("cupons").insert(novo);
  // 23505: já existe um cupom com esse código
  if (error?.code === "23505") return Response.json({ erro: "ja_existe" }, { status: 409 });
  if (error) return falha("criar cupom", error);
  return Response.json({ ok: true });
}

function falha(onde: string, erro: unknown) {
  console.error(`admin: ${onde}`, erro);
  return Response.json({ erro: "indisponivel" }, { status: 500 });
}
