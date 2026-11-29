import { z } from "zod";
import { exigirAdmin } from "@/lib/admin";
import { slugOrigem } from "@/lib/origem";
import { bancoDeDados } from "@/lib/supabase";

// Links prontos do painel: um por lugar onde o Luiz divulga (Instagram, WhatsApp, parceiros...)
export type OrigemAdmin = { slug: string; nome: string; criado_em: string };

export async function GET() {
  const acesso = await exigirAdmin();
  if ("erro" in acesso) return acesso.erro;
  const { data, error } = await bancoDeDados().from("origens").select("*").order("criado_em");
  if (error) return falha("listar origens", error);
  // Cliques somados por link (a tabela guarda por dia)
  const { data: linhas, error: erroCliques } = await bancoDeDados().from("origem_cliques").select("origem, cliques");
  if (erroCliques) return falha("listar cliques", erroCliques);
  const cliques: Record<string, number> = {};
  for (const l of linhas as { origem: string; cliques: number }[]) cliques[l.origem] = (cliques[l.origem] ?? 0) + l.cliques;
  return Response.json({ origens: data as OrigemAdmin[], cliques }, { headers: { "Cache-Control": "no-store" } });
}

// O Luiz dá um nome ("Parceira Maria") e o link sai com o final pronto (?origem=parceira-maria)
const esquema = z.object({ nome: z.string().trim().min(1).max(60) });

export async function POST(request: Request) {
  const acesso = await exigirAdmin();
  if ("erro" in acesso) return acesso.erro;
  const corpo = esquema.safeParse(await request.json().catch(() => null));
  const slug = corpo.success ? slugOrigem(corpo.data.nome) : "";
  if (!corpo.success || !slug) return Response.json({ erro: "invalido" }, { status: 400 });
  if (["direto", "instagram", "facebook", "tiktok", "google"].includes(slug))
    return Response.json({ erro: "reservado" }, { status: 409 });
  const { error } = await bancoDeDados().from("origens").insert({ slug, nome: corpo.data.nome });
  // 23505: já existe um link com esse final
  if (error?.code === "23505") return Response.json({ erro: "ja_existe" }, { status: 409 });
  if (error) return falha("criar origem", error);
  return Response.json({ ok: true, slug });
}

// Apagar só tira o link da lista; os pedidos que vieram por ele continuam com a origem
export async function DELETE(request: Request) {
  const acesso = await exigirAdmin();
  if ("erro" in acesso) return acesso.erro;
  const slug = new URL(request.url).searchParams.get("slug") ?? "";
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return Response.json({ erro: "invalido" }, { status: 400 });
  const { error } = await bancoDeDados().from("origens").delete().eq("slug", slug);
  if (error) return falha("apagar origem", error);
  return Response.json({ ok: true });
}

function falha(onde: string, erro: unknown) {
  console.error(`admin: ${onde}`, erro);
  return Response.json({ erro: "indisponivel" }, { status: 500 });
}
