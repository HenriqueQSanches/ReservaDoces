"use client";

import { useState, useSyncExternalStore } from "react";
import { classeToque } from "@/components/Tela";

// Aviso de novidade no painel (18/11/2026): aparece uma vez em cada aparelho e some depois de fechado.
// Fica guardado só no navegador; se o armazenamento falhar, não mostra (melhor não incomodar).
const CHAVE = "painel-aviso-cupom-valor-2026-11";

function jaViu() {
  try {
    return localStorage.getItem(CHAVE) === "1";
  } catch {
    return true;
  }
}

const assinar = (avisar: () => void) => {
  window.addEventListener("storage", avisar);
  return () => window.removeEventListener("storage", avisar);
};

export function AvisoNovidade({ verCupons }: { verCupons: () => void }) {
  // No servidor conta como visto, para o aviso só aparecer depois de abrir no navegador
  const visto = useSyncExternalStore(assinar, jaViu, () => true);
  const [fechado, setFechado] = useState(false);
  if (visto || fechado) return null;

  function fechar() {
    try {
      localStorage.setItem(CHAVE, "1");
    } catch {}
    setFechado(true);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="aviso-novidade-titulo"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
    >
      <div className="w-full max-w-md animate-entrar rounded-2xl bg-white p-5 shadow-xl">
        <p className="text-xs font-semibold tracking-wide text-green-700 uppercase">Novidade</p>
        <h2 id="aviso-novidade-titulo" className="mt-1 text-lg font-bold">
          Cupom de 100% e cupom em reais
        </h2>
        <div className="mt-3 space-y-2 text-sm text-neutral-700">
          <p>
            Agora dá para criar cupom de <strong>100%</strong> ou de <strong>valor em reais</strong> (ex.: R$ 250). Se o
            pedido passar do valor, a pessoa paga só a diferença. Se o cupom cobrir tudo, ela confirma a reserva sem
            pagar nada e o pedido já entra como pago.
          </p>
          <p>
            Você também escolhe <strong>quantas vezes</strong> cada cupom pode ser usado. Para troca ou presente, use
            &quot;Uma vez só&quot;: assim o código não serve para mais ninguém.
          </p>
        </div>
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => {
              fechar();
              verCupons();
            }}
            className={`${classeToque} h-11 flex-1 rounded-xl bg-neutral-900 text-sm font-medium text-white`}
          >
            Ver cupons
          </button>
          <button
            type="button"
            onClick={fechar}
            className={`${classeToque} h-11 flex-1 rounded-xl border border-neutral-300 text-sm font-medium`}
          >
            Entendi
          </button>
        </div>
      </div>
    </div>
  );
}
