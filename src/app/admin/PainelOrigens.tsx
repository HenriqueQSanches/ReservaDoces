"use client";

import { useMemo, useState } from "react";
import { classeToque } from "@/components/Tela";
import { moeda } from "@/lib/formatar";
import { nomeOrigem, slugOrigem } from "@/lib/origem";
import type { OrigemAdmin } from "@/app/api/admin/origens/route";
import type { PedidoAdmin } from "@/lib/pedidosAdmin";

const valendo = (s: string) => s === "pago" || s === "entregue";
// Chave da origem para agrupar e filtrar (pedidos anteriores a 27/11 não têm origem)
export const chaveOrigem = (p: Pick<PedidoAdmin, "origem">) => p.origem ?? "nao-informada";
// Veio por link especial (e não por palpite do site, nem pelo link normal)
const porLink = (p: Pick<PedidoAdmin, "origem" | "origem_certa">) => !!p.origem && p.origem !== "direto" && p.origem_certa !== false;

type Linha = { chave: string; nome: string; cliques: number; reservas: number; centavos: number };

// Aba "Origens" do painel (pedido do Luiz, 27/11/2026), em três partes separadas:
// 1. os links para ele copiar e mandar em cada lugar (todos levam ao mesmo site; só muda o final ?origem=...);
// 2. o resultado de cada link: cliques, reservas e valor vendido;
// 3. as reservas de quem chegou sem link especial.
export function PainelOrigens({
  origens,
  cliques,
  pedidos,
  ocupado,
  criar,
  apagar,
  verPedidos,
}: {
  origens: OrigemAdmin[];
  cliques: Record<string, number>;
  pedidos: PedidoAdmin[];
  ocupado: string | null;
  criar: (nome: string) => Promise<string | null>;
  apagar: (slug: string) => Promise<void>;
  verPedidos: (chave: string) => void;
}) {
  const [nome, setNome] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<string | null>(null);

  const { comLink, semLink } = useMemo(() => {
    // Todo link da lista aparece, mesmo zerado; link fora da lista aparece se teve clique ou reserva
    const comLink = new Map<string, Linha>();
    const linhaDoLink = (slug: string) => {
      let linha = comLink.get(slug);
      if (!linha) {
        linha = { chave: slug, nome: nomeOrigem(slug, true, origens), cliques: cliques[slug] ?? 0, reservas: 0, centavos: 0 };
        comLink.set(slug, linha);
      }
      return linha;
    };
    for (const o of origens) linhaDoLink(o.slug);
    for (const slug of Object.keys(cliques)) linhaDoLink(slug);

    const semLink = new Map<string, Linha>();
    for (const p of pedidos) {
      if (!valendo(p.status)) continue;
      const chave = chaveOrigem(p);
      let linha: Linha;
      if (porLink(p)) linha = linhaDoLink(chave);
      else {
        linha = semLink.get(chave) ?? { chave, nome: nomeOrigem(p.origem, p.origem_certa, origens), cliques: 0, reservas: 0, centavos: 0 };
        semLink.set(chave, linha);
      }
      linha.reservas += 1;
      linha.centavos += p.total_centavos - p.desconto_centavos;
    }
    const ordem = (a: Linha, b: Linha) => b.reservas - a.reservas || b.cliques - a.cliques || b.centavos - a.centavos;
    return { comLink: [...comLink.values()].sort(ordem), semLink: [...semLink.values()].sort(ordem) };
  }, [pedidos, origens, cliques]);

  const endereco = (slug: string) => `${typeof location === "undefined" ? "" : location.origin}/?origem=${slug}`;
  const novoSlug = slugOrigem(nome);

  async function copiar(slug: string) {
    try {
      await navigator.clipboard.writeText(endereco(slug));
      setCopiado(slug);
      setTimeout(() => setCopiado((c) => (c === slug ? null : c)), 2000);
    } catch {
      window.prompt("Copie o link:", endereco(slug));
    }
  }

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!novoSlug) return;
    setErro(null);
    const falha = await criar(nome.trim());
    if (falha) setErro(falha);
    else setNome("");
  }

  const numero = (rotulo: string, valor: string) => (
    <div className="rounded-xl bg-neutral-100 px-2 py-2 text-center">
      <p className="text-base font-bold leading-tight">{valor}</p>
      <p className="mt-0.5 text-[11px] uppercase tracking-wide text-neutral-500">{rotulo}</p>
    </div>
  );

  return (
    <section className="mt-5 space-y-8">
      <div className="rounded-2xl bg-neutral-100 p-4 text-sm text-neutral-700">
        <p className="font-bold text-neutral-900">Como funciona</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Copie o link do lugar onde você vai divulgar (bio, stories, WhatsApp...).</li>
          <li>Cole esse link lá, no lugar do link normal do site.</li>
          <li>Volte aqui para ver quantas pessoas abriram cada link e quantas reservaram.</li>
        </ol>
      </div>

      <div>
        <h2 className="font-bold">1. Links para divulgar</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Todos levam ao mesmo site. Use um link diferente em cada lugar para saber de onde veio cada cliente.
        </p>
        <ul className="mt-3 space-y-2">
          {origens.map((o) => (
            <li key={o.slug} className="rounded-2xl border border-neutral-200 p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium">{o.nome}</p>
                <button
                  type="button"
                  onClick={() => copiar(o.slug)}
                  className={`${classeToque} shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${
                    copiado === o.slug ? "bg-green-100 text-green-800" : "bg-neutral-900 text-white"
                  }`}
                >
                  {copiado === o.slug ? "Copiado" : "Copiar link"}
                </button>
              </div>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="min-w-0 truncate text-xs text-neutral-500">{endereco(o.slug)}</p>
                <button
                  type="button"
                  disabled={ocupado === o.slug}
                  onClick={() => apagar(o.slug)}
                  className="shrink-0 text-xs text-neutral-500 underline underline-offset-4 disabled:opacity-50"
                >
                  Tirar da lista
                </button>
              </div>
            </li>
          ))}
        </ul>

        <form onSubmit={enviar} className="mt-3 rounded-2xl border border-dashed border-neutral-300 p-4">
          <h3 className="text-sm font-bold">Criar link novo</h3>
          <p className="mt-1 text-sm text-neutral-500">Ex.: um para cada parceiro que divulga, para saber quem traz cliente.</p>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            maxLength={60}
            placeholder="Ex.: Parceira Maria"
            className="mt-3 h-11 w-full rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-neutral-900"
          />
          {novoSlug && <p className="mt-2 truncate text-xs text-neutral-500">O link vai ficar: {endereco(novoSlug)}</p>}
          {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
          <button
            type="submit"
            disabled={!novoSlug || ocupado === "nova-origem"}
            className={`${classeToque} mt-3 h-11 w-full rounded-xl bg-acao text-sm font-medium text-white disabled:opacity-50`}
          >
            Criar link
          </button>
        </form>
      </div>

      <div>
        <h2 className="font-bold">2. Resultado de cada link</h2>
        <p className="mt-1 text-sm text-neutral-500">
          Cliques: quantas vezes o link foi aberto. Reservas: só as pagas ou entregues. Toque num link para ver os pedidos.
        </p>
        <ul className="mt-3 space-y-2">
          {comLink.map((l) => (
            <li key={l.chave}>
              <button
                type="button"
                onClick={() => verPedidos(l.chave)}
                className={`${classeToque} w-full rounded-2xl border border-neutral-200 p-3 text-left`}
              >
                <p className="text-sm font-medium">{l.nome}</p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {numero("Cliques", String(l.cliques))}
                  {numero("Reservas", String(l.reservas))}
                  {numero("Vendido", moeda(l.centavos))}
                </div>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div>
        <h2 className="font-bold">3. Quem chegou sem link especial</h2>
        <p className="mt-1 text-sm text-neutral-500">Aqui não tem clique para contar, só as reservas pagas ou entregues.</p>
        {semLink.length === 0 ? (
          <p className="mt-3 text-sm text-neutral-500">Nenhuma reserva paga por aqui ainda.</p>
        ) : (
          <ul className="mt-3 divide-y divide-neutral-200 rounded-2xl border border-neutral-200">
            {semLink.map((l) => (
              <li key={l.chave}>
                <button
                  type="button"
                  onClick={() => verPedidos(l.chave)}
                  className={`${classeToque} flex w-full items-center justify-between gap-3 px-4 py-3 text-left`}
                >
                  <span className={`text-sm font-medium ${l.chave === "nao-informada" ? "text-neutral-500" : ""}`}>{l.nome}</span>
                  <span className="shrink-0 text-sm text-neutral-600">
                    {l.reservas === 1 ? "1 reserva" : `${l.reservas} reservas`} · {moeda(l.centavos)}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-2 text-xs text-neutral-500">
          &quot;Provável&quot;: a cliente entrou pelo link normal e o site adivinhou pelo aplicativo. &quot;Direto&quot;: link normal,
          sem dar para saber de onde. &quot;Não informada&quot;: pedidos de antes dos links.
        </p>
      </div>
    </section>
  );
}
