"use client";

import { useState } from "react";
import { classeToque } from "@/components/Tela";
import { descricaoDoCupom, mensagemDoCupom, normalizarCupom } from "@/config/campanha";
import { moeda } from "@/lib/formatar";
import { formatarWhatsapp } from "@/lib/textoWhatsapp";
import type { CupomAdmin } from "@/app/api/admin/cupons/route";
import type { PedidoAdmin } from "@/lib/pedidosAdmin";

const usado = (s: string) => s === "pago" || s === "entregue" || s === "estornar";
const MAX_MENSAGEM = 200;
// Nome de exemplo só para a prévia da mensagem no painel
const NOME_EXEMPLO = "Ana";

export type NovoCupom = {
  codigo: string;
  percentual: number | null;
  valor_centavos: number | null;
  limite_usos: number | null;
  mensagem: string;
};
export type MudancaCupom = { ativo?: boolean; limite_usos?: number | null; mensagem?: string | null };

type Tipo = "percentual" | "valor";
type Limite = "uma" | "sem" | "outro";

// "250", "250,50" ou "R$ 1.250,00" viram centavos; texto inválido vira NaN
function centavosDoTexto(texto: string) {
  const limpo = texto.replace(/[R$\s.]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(limpo)) return NaN;
  return Math.round(Number(limpo) * 100);
}

const textoLimite = (limite: number | null) =>
  limite == null ? "sem limite de usos" : limite === 1 ? "uso único" : `até ${limite} usos`;

// Aba "Cupons" do painel. Cada cupom dá desconto em porcentagem (até 100%) ou em reais, e o Luiz escolhe
// quantas vezes ele pode ser usado (pedido dele em 18/11/2026). Se o cupom cobre o pedido inteiro, a cliente
// não paga nada. Cada cupom pode ter uma mensagem para a tela de resumo, com {nome} no lugar do primeiro nome.
export function PainelCupons({
  cupons,
  pedidos,
  ocupado,
  criar,
  mudar,
}: {
  cupons: CupomAdmin[];
  pedidos: PedidoAdmin[];
  ocupado: string | null;
  criar: (novo: NovoCupom) => Promise<string | null>;
  mudar: (codigo: string, dados: MudancaCupom) => Promise<void>;
}) {
  const [codigo, setCodigo] = useState("");
  const [tipo, setTipo] = useState<Tipo>("percentual");
  const [percentual, setPercentual] = useState("10");
  const [valor, setValor] = useState("");
  // Enquanto o Luiz não escolher, o limite acompanha o desconto: 100% ou valor em reais começa em "uma vez só"
  const [limite, setLimite] = useState<Limite | null>(null);
  const [outroLimite, setOutroLimite] = useState("2");
  const [mensagem, setMensagem] = useState("");
  const [erro, setErro] = useState<string | null>(null);

  const codigoNorm = normalizarCupom(codigo);
  const pct = Number(percentual);
  const centavos = centavosDoTexto(valor);
  const descontoGrande = tipo === "valor" || pct === 100;
  const limiteEscolhido: Limite = limite ?? (descontoGrande ? "uma" : "sem");
  const outro = Number(outroLimite);
  const limiteUsos = limiteEscolhido === "uma" ? 1 : limiteEscolhido === "sem" ? null : outro;

  const descontoValido =
    tipo === "percentual"
      ? Number.isInteger(pct) && pct >= 1 && pct <= 100
      : Number.isInteger(centavos) && centavos >= 100 && centavos <= 10_000_000;
  const limiteValido = limiteEscolhido !== "outro" || (Number.isInteger(outro) && outro >= 1 && outro <= 10_000);
  const valido =
    /^[A-Z0-9]{3,20}$/.test(codigoNorm) && descontoValido && limiteValido && mensagem.length <= MAX_MENSAGEM;

  const campo = "h-11 rounded-xl border border-neutral-300 px-3 text-base outline-none focus:border-neutral-900";
  const escolha = (ativa: boolean) =>
    `${classeToque} h-10 rounded-xl px-3 text-sm font-medium ${
      ativa ? "bg-neutral-900 text-white" : "border border-neutral-300 text-neutral-700"
    }`;

  return (
    <section className="mt-5 space-y-3">
      <p className="text-sm text-neutral-500">
        Quem digitar um cupom ativo na tela de pagamento ganha o desconto no valor final. Cupom em porcentagem: o sinal
        continua sobre o preço cheio. Cupom em reais: o sinal é sobre o que falta. Se o cupom cobre o pedido inteiro, a
        cliente não paga nada e o pedido já entra como pago. Desligar um cupom vale na hora para quem ainda não pagou.
        Os pedidos com cupom aparecem no filtro &quot;Com cupom&quot; da aba Pedidos.
      </p>

      {cupons.map((c) => (
        <CartaoCupom key={c.codigo} cupom={c} pedidos={pedidos} ocupado={ocupado === c.codigo} mudar={mudar} />
      ))}

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valido) return;
          setErro(null);
          const falhou = await criar({
            codigo: codigoNorm,
            percentual: tipo === "percentual" ? pct : null,
            valor_centavos: tipo === "valor" ? centavos : null,
            limite_usos: limiteUsos,
            mensagem,
          });
          if (falhou) setErro(falhou);
          else {
            setCodigo("");
            setValor("");
            setLimite(null);
            setMensagem("");
          }
        }}
        className="rounded-2xl border border-dashed border-neutral-300 p-4"
      >
        <p className="font-bold">Novo cupom</p>

        <label className="mt-3 block text-sm">
          <span className="mb-1 block text-neutral-600">Código</span>
          <input
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="EX.: VIP10"
            maxLength={20}
            autoCapitalize="characters"
            className={`${campo} w-44 uppercase`}
          />
          <span className="mt-1 block text-xs text-neutral-500">Só letras e números, de 3 a 20 caracteres.</span>
        </label>

        <div className="mt-3 text-sm">
          <span className="mb-1 block text-neutral-600">Tipo de desconto</span>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setTipo("percentual")} className={escolha(tipo === "percentual")}>
              Porcentagem
            </button>
            <button type="button" onClick={() => setTipo("valor")} className={escolha(tipo === "valor")}>
              Valor em reais
            </button>
          </div>
        </div>

        <label className="mt-3 block text-sm">
          {tipo === "percentual" ? (
            <>
              <span className="mb-1 block text-neutral-600">Desconto (%)</span>
              <input
                inputMode="numeric"
                value={percentual}
                onChange={(e) => setPercentual(e.target.value)}
                className={`${campo} w-20 text-center`}
              />
              <span className="mt-1 block text-xs text-neutral-500">De 1 a 100. Com 100%, a cliente não paga nada.</span>
            </>
          ) : (
            <>
              <span className="mb-1 block text-neutral-600">Valor do desconto (R$)</span>
              <input
                inputMode="decimal"
                value={valor}
                onChange={(e) => setValor(e.target.value)}
                placeholder="Ex.: 250"
                className={`${campo} w-32`}
              />
              <span className="mt-1 block text-xs text-neutral-500">
                Se o pedido passar desse valor, a cliente paga só a diferença. Se for menor, não paga nada, e a sobra
                não fica guardada.
              </span>
            </>
          )}
        </label>

        <div className="mt-3 text-sm">
          <span className="mb-1 block text-neutral-600">Quantas vezes pode ser usado</span>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setLimite("uma")} className={escolha(limiteEscolhido === "uma")}>
              Uma vez só
            </button>
            <button type="button" onClick={() => setLimite("sem")} className={escolha(limiteEscolhido === "sem")}>
              Sem limite
            </button>
            <button type="button" onClick={() => setLimite("outro")} className={escolha(limiteEscolhido === "outro")}>
              Outro número
            </button>
            {limiteEscolhido === "outro" && (
              <input
                inputMode="numeric"
                value={outroLimite}
                onChange={(e) => setOutroLimite(e.target.value)}
                aria-label="Número de usos"
                className={`${campo} w-20 text-center`}
              />
            )}
          </div>
          {descontoGrande && limiteEscolhido === "sem" && (
            <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Atenção: sem limite, qualquer pessoa que souber o código pode usar quantas vezes quiser. Para troca ou
              presente, o mais seguro é &quot;Uma vez só&quot;.
            </p>
          )}
        </div>

        <CampoMensagem valor={mensagem} mudar={setMensagem} />

        <button
          type="submit"
          disabled={!valido || ocupado === "novo-cupom"}
          className={`${classeToque} mt-3 h-11 w-full rounded-xl bg-neutral-900 px-4 text-sm font-medium text-white disabled:bg-neutral-300`}
        >
          {ocupado === "novo-cupom" ? "Criando..." : "Criar cupom"}
        </button>
        {erro && <p className="mt-2 text-sm text-red-700">{erro}</p>}
      </form>
    </section>
  );
}

function CartaoCupom({
  cupom: c,
  pedidos,
  ocupado,
  mudar,
}: {
  cupom: CupomAdmin;
  pedidos: PedidoAdmin[];
  ocupado: boolean;
  mudar: (codigo: string, dados: MudancaCupom) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  const [mensagem, setMensagem] = useState(c.mensagem ?? "");

  const comCupom = pedidos.filter((p) => p.cupom_codigo === c.codigo && usado(p.status));
  const descontos = comCupom.reduce((s, p) => s + p.desconto_centavos, 0);
  const esgotado = c.limite_usos != null && comCupom.length >= c.limite_usos;

  // Mudar o limite: número de usos, ou vazio para sem limite
  function mudarLimite() {
    const resposta = window.prompt(
      `Quantas vezes o cupom ${c.codigo} pode ser usado no total? Deixe vazio para sem limite.`,
      c.limite_usos == null ? "" : String(c.limite_usos),
    );
    if (resposta === null) return;
    const texto = resposta.trim();
    const numero = Number(texto);
    if (texto && !(Number.isInteger(numero) && numero >= 1 && numero <= 10_000)) {
      window.alert("Use um número inteiro de 1 a 10000, ou deixe vazio para sem limite.");
      return;
    }
    mudar(c.codigo, { limite_usos: texto ? numero : null });
  }

  return (
    <div className="rounded-2xl border border-neutral-200 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-bold">
            {c.codigo} <span className="font-normal text-neutral-600">· {descricaoDoCupom(c)}</span>
          </p>
          <p className="mt-1 text-sm text-neutral-600">
            {comCupom.length} {comCupom.length === 1 ? "pedido pago" : "pedidos pagos"}
            {c.limite_usos != null ? ` de ${c.limite_usos}` : ""}
            {descontos > 0 ? ` · ${moeda(descontos)} em descontos` : ""}
          </p>
          <p className="mt-1 text-xs">
            <span className={`font-medium ${!c.ativo ? "text-neutral-400" : esgotado ? "text-amber-700" : "text-green-700"}`}>
              {!c.ativo ? "Desligado" : esgotado ? "Já usado todas as vezes" : "Ativo"}
            </span>
            <span className="text-neutral-500"> · {textoLimite(c.limite_usos)} · </span>
            <button
              type="button"
              disabled={ocupado}
              onClick={mudarLimite}
              className={`${classeToque} font-medium text-neutral-700 underline underline-offset-4 disabled:opacity-50`}
            >
              mudar
            </button>
          </p>
        </div>
        <button
          type="button"
          disabled={ocupado}
          onClick={() => mudar(c.codigo, { ativo: !c.ativo })}
          className={`${classeToque} shrink-0 rounded-lg border border-neutral-300 px-3 py-2 text-sm disabled:opacity-50`}
        >
          {c.ativo ? "Desligar" : "Ligar"}
        </button>
      </div>

      {editando ? (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await mudar(c.codigo, { mensagem: mensagem.trim() || null });
            setEditando(false);
          }}
        >
          <CampoMensagem valor={mensagem} mudar={setMensagem} />
          <div className="mt-3 flex gap-2">
            <button
              type="submit"
              disabled={ocupado || mensagem.length > MAX_MENSAGEM}
              className={`${classeToque} h-10 flex-1 rounded-xl bg-neutral-900 text-sm font-medium text-white disabled:bg-neutral-300`}
            >
              {ocupado ? "Salvando..." : "Salvar mensagem"}
            </button>
            <button
              type="button"
              onClick={() => {
                setMensagem(c.mensagem ?? "");
                setEditando(false);
              }}
              className={`${classeToque} h-10 rounded-xl border border-neutral-300 px-4 text-sm`}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 border-t border-neutral-100 pt-3 text-sm">
          <p className="text-neutral-600">
            {c.mensagem ? (
              <>
                <span className="text-neutral-500">Mensagem: </span>
                <span className="text-neutral-900">{formatarWhatsapp(c.mensagem)}</span>
              </>
            ) : (
              <span className="text-neutral-400">Sem mensagem: a cliente vê só o aviso de cupom aplicado.</span>
            )}
          </p>
          <button
            type="button"
            onClick={() => setEditando(true)}
            className={`${classeToque} mt-1 font-medium underline underline-offset-4`}
          >
            {c.mensagem ? "Editar mensagem" : "Escrever mensagem"}
          </button>
        </div>
      )}
    </div>
  );
}

// Campo da mensagem com a prévia de como a cliente vai ver
function CampoMensagem({ valor, mudar }: { valor: string; mudar: (v: string) => void }) {
  return (
    <label className="mt-3 block text-sm">
      <span className="mb-1 block text-neutral-600">Mensagem para quem usar o cupom (opcional)</span>
      <textarea
        value={valor}
        onChange={(e) => mudar(e.target.value)}
        rows={3}
        maxLength={MAX_MENSAGEM}
        placeholder="Ex.: Parabéns, {nome}! Você é especial pra gente."
        className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-base outline-none focus:border-neutral-900"
      />
      <span className="mt-1 block text-xs text-neutral-500">
        Escreva {"{nome}"} onde deve entrar o primeiro nome da cliente. Como no WhatsApp: *negrito*, _itálico_ e
        ~riscado~. {valor.length}/{MAX_MENSAGEM}
      </span>
      {valor.trim() && (
        <span className="mt-2 block rounded-xl bg-neutral-50 px-3 py-2 text-sm">
          <span className="text-neutral-500">Prévia: </span>
          <span className="font-medium text-neutral-900">
            {formatarWhatsapp(mensagemDoCupom(valor.trim(), NOME_EXEMPLO))}
          </span>
        </span>
      )}
    </label>
  );
}
