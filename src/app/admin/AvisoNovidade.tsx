"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import { classeToque } from "@/components/Tela";

// Aviso de novidades no painel: cada novidade aparece uma vez em cada aparelho e some depois de fechada.
// Fica guardado só no navegador; se o armazenamento falhar, não mostra (melhor não incomodar).
// Para anunciar algo novo, é só pôr outra novidade no começo da lista, com uma chave nova.
type Novidade = { chave: string; titulo: string; texto: ReactNode };

const NOVIDADES: Novidade[] = [
  {
    chave: "painel-aviso-resumo-e-datas-2026-11",
    titulo: "Resumo no WhatsApp e datas do pedido",
    texto: (
      <>
        <p>
          Nos pedidos pagos agora tem o botão <strong>Enviar resumo</strong>: ele abre o WhatsApp da cliente com o
          resumo do pedido pronto. É só apertar enviar.
        </p>
        <p>
          Cada pedido também mostra <strong>quando foi feito e quando foi pago</strong>, para bater com o extrato. A
          planilha ganhou a coluna &quot;Pago em&quot;.
        </p>
      </>
    ),
  },
  {
    chave: "painel-aviso-cupom-valor-2026-11",
    titulo: "Cupom de 100% e cupom em reais",
    texto: (
      <>
        <p>
          Agora dá para criar cupom de <strong>100%</strong> ou de <strong>valor em reais</strong> (ex.: R$ 250). Se o
          pedido passar do valor, a pessoa paga só a diferença. Se o cupom cobrir tudo, ela confirma a reserva sem
          pagar nada e o pedido já entra como pago.
        </p>
        <p>
          Você também escolhe <strong>quantas vezes</strong> cada cupom pode ser usado. Para troca ou presente, use
          &quot;Uma vez só&quot;: assim o código não serve para mais ninguém.
        </p>
      </>
    ),
  },
];

function naoVistas() {
  try {
    return NOVIDADES.filter((n) => localStorage.getItem(n.chave) !== "1")
      .map((n) => n.chave)
      .join(",");
  } catch {
    return "";
  }
}

const assinar = (avisar: () => void) => {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
};

export function AvisoNovidade({ verCupons }: { verCupons: () => void }) {
  // No servidor conta como tudo visto, para o aviso só aparecer depois de abrir no navegador
  const chaves = useSyncExternalStore(assinar, naoVistas, () => "");
  const [fechado, setFechado] = useState(false);
  const pendentes = NOVIDADES.filter((n) => chaves.split(",").includes(n.chave));
  if (fechado || pendentes.length === 0) return null;
  const temCupom = pendentes.some((n) => n.chave === "painel-aviso-cupom-valor-2026-11");

  function fechar() {
    try {
      for (const n of pendentes) localStorage.setItem(n.chave, "1");
    } catch {}
    setFechado(true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Novidades no painel"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
    >
      <div className="max-h-[85dvh] w-full max-w-md animate-entrar overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <p className="text-xs font-semibold tracking-wide text-green-700 uppercase">
          {pendentes.length > 1 ? "Novidades" : "Novidade"}
        </p>
        {pendentes.map((n, i) => (
          <section key={n.chave} className={i > 0 ? "mt-5 border-t border-neutral-100 pt-4" : "mt-1"}>
            <h2 className="text-lg font-bold">{n.titulo}</h2>
            <div className="mt-2 space-y-2 text-sm text-neutral-700">{n.texto}</div>
          </section>
        ))}
        <div className="mt-5 flex gap-2">
          {temCupom && (
            <button
              type="button"
              onClick={() => {
                fechar();
                verCupons();
              }}
              className={`${classeToque} h-11 flex-1 rounded-xl border border-neutral-300 text-sm font-medium`}
            >
              Ver cupons
            </button>
          )}
          <button
            type="button"
            onClick={fechar}
            className={`${classeToque} h-11 flex-1 rounded-xl bg-neutral-900 text-sm font-medium text-white`}
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
