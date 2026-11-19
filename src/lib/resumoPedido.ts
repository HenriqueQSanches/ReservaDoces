// Resumo do pedido para o Luiz mandar no WhatsApp da cliente pelo botão "Enviar resumo" do painel
// (pedido dele em 19/11/2026: começar a conversa com quem comprou sem clicar em "acompanhar meu pedido").
// Roda no navegador; usa a mesma formatação do WhatsApp (*negrito*).
import { campanha, primeiroNome, produtos } from "@/config/campanha";
import { dataCurta, moeda } from "@/lib/formatar";
import { faltaDoPedido, pagoDoPedido } from "@/lib/valores";
import type { PedidoAdmin } from "@/lib/pedidosAdmin";

const nomeProduto = (id: string) => produtos.find((p) => p.id === id)?.nome ?? id;

// "12/11 às 14:32", no horário de São Paulo
export function dataHora(iso: string) {
  const d = new Date(iso);
  const data = d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit" });
  const hora = d.toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
  return `${data} às ${hora}`;
}

export function textoResumo(p: PedidoAdmin) {
  const retirada = p.modalidade === "retirada";
  const falta = faltaDoPedido(p);
  const endereco = retirada
    ? campanha.enderecoRetirada
    : [p.rua, p.numero_endereco, p.complemento, p.bairro, p.cidade].filter(Boolean).join(", ") +
      (p.cep ? `, CEP ${p.cep}` : "");

  const linhas = [
    `Olá, ${primeiroNome(p.nome)}! Aqui é da Nathalia Perissato Brigaderia. Recebemos a sua reserva de Natal, segue o resumo:`,
    "",
    `*Pedido ${p.numero}*`,
    ...p.itens_pedido.map((i) => `${i.quantidade}x ${nomeProduto(i.produto_id)}`),
    "",
    `*${retirada ? "Retirada" : "Entrega"}:* ${dataCurta(p.data_recebimento)}${p.hora_retirada != null ? `, às ${p.hora_retirada}h` : ""}`,
    endereco,
    "",
    `Total: ${moeda(p.total_centavos)}`,
    ...(p.cupom_codigo && p.desconto_centavos > 0 ? [`Cupom ${p.cupom_codigo}: −${moeda(p.desconto_centavos)}`] : []),
    `Pago: ${moeda(pagoDoPedido(p))}`,
    `Falta pagar ${retirada ? "na retirada" : "na entrega"}: ${falta > 0 ? moeda(falta) : "nada"}`,
    "",
    "Qualquer dúvida é só chamar por aqui!",
  ];
  return linhas.join("\n");
}
