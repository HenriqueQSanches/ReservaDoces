import { z } from "zod";
import { bancoDeDados } from "@/lib/supabase";

// Conta um clique no link especial (?origem=...). Chamado pelo site quando a página abre, uma vez por visita.
// Se a contagem falhar, a cliente não percebe nada: o site segue normal.
const esquema = z.object({ origem: z.string().regex(/^[a-z0-9-]{1,40}$/) });

export async function POST(request: Request) {
  const corpo = esquema.safeParse(await request.json().catch(() => null));
  if (!corpo.success) return Response.json({ ok: false }, { status: 400 });
  const { error } = await bancoDeDados().rpc("contar_clique", { p_origem: corpo.data.origem });
  if (error) console.error("origem: contar clique", error);
  return Response.json({ ok: !error }, { headers: { "Cache-Control": "no-store" } });
}
