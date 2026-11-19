// Dados da campanha. Endereço, datas, horários, sinal, WhatsApp, limites e os panetones vieram do Luiz (06 e 07/11/2026).
// Fotos do Luiz (09/11/2026): inteiro, corte e no prato; tortas inteira e fatia. Outros sabores de Torta Cookie podem chegar.

// Os limites contam por grupo, somando todos os sabores (18 panetones, independente do sabor)
export type Grupo = "panetone" | "torta";

export type Produto = {
  id: string;
  grupo: Grupo;
  nome: string;
  descricao: string;
  // Trechos da descrição com um leve destaque na vitrine (precisam aparecer iguais na descrição)
  destaques?: string[];
  peso?: string;
  precoCentavos: number;
  imagens: string[];
};

export type Modalidade = "retirada" | "entrega";

export const grupos: Record<Grupo, { nome: string; plural: string }> = {
  panetone: { nome: "Panetone", plural: "panetones" },
  torta: { nome: "Torta Cookie", plural: "tortas cookie" },
};

export const campanha = {
  // Tempo que a vaga fica segura enquanto a cliente paga
  validadeMinutos: 15,
  // Sinal: 30% do pedido, nunca menos que R$ 70 (Luiz, 08/11/2026). Sem devolução em caso de desistência.
  sinalMinimoCentavos: 7000,
  sinalPercentual: 30,
  // Atendimento: (11) 95878-2711
  whatsapp: "5511958782711",
  enderecoRetirada: "Rua Francisco Lobo, 71, Parque São Rafael, São Paulo, SP, CEP 08311-140",
  datas: {
    // Retirada: 16 a 23/12 com hora marcada, menos o dia 19 (exclusivo da entrega)
    retirada: ["2026-12-16", "2026-12-17", "2026-12-18", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23"],
    // Entrega: dois dias fixos, sem escolha de horário
    entrega: ["2026-12-12", "2026-12-19"],
  } satisfies Record<Modalidade, string[]>,
  // Cada data sai do site sozinha esses dias antes, ao meio-dia (com 2, o dia 12 fecha no dia 10 às 12h).
  // O Luiz pode fechar ou reabrir qualquer data à mão no painel, por cima disso.
  antecedenciaDias: 2,
  horaFechamento: 12,
  // Horários de retirada, de hora em hora
  horariosRetirada: [10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  // Os limites por produto, data e bloco ficam no banco (tabela "limites") e o Luiz edita no painel
};

// Cada sabor vira um item aqui, com o grupo certo.
// Nome, descrição, peso e preço do Luiz (07/11/2026); fotos de 09/11/2026. Podem chegar mais sabores de torta.
export const produtos: Produto[] = [
  {
    id: "panetone-cacau-castanhas",
    grupo: "panetone",
    nome: "Cacau & Castanhas",
    descricao:
      "Panetone de fermentação natural recheado com Brigadeiro de Cacau 70%, Castanhas de Caju caramelizadas e toques de Flor de Sal.",
    destaques: ["fermentação natural", "Brigadeiro de Cacau 70%", "Castanhas de Caju caramelizadas", "Flor de Sal"],
    peso: "Aprox. 985g",
    precoCentavos: 15000,
    imagens: ["/produtos/cacau-castanhas-inteiro.webp", "/produtos/cacau-castanhas-corte.webp", "/produtos/cacau-castanhas-prato.webp"],
  },
  {
    id: "panetone-frutas-vermelhas",
    grupo: "panetone",
    nome: "Frutas Vermelhas",
    descricao: "Panetone de fermentação natural recheado com Brigadeiro de Chocolate Branco e Geleia de Frutas Vermelhas.",
    destaques: ["fermentação natural", "Brigadeiro de Chocolate Branco", "Geleia de Frutas Vermelhas"],
    peso: "Aprox. 985g",
    precoCentavos: 15000,
    imagens: ["/produtos/frutas-vermelhas-inteiro.webp", "/produtos/frutas-vermelhas-corte.webp", "/produtos/frutas-vermelhas-prato.webp"],
  },
  {
    id: "panetone-pistache",
    grupo: "panetone",
    nome: "Pistache",
    descricao: "Panetone de fermentação natural recheado com Brigadeiro de Pistache 100% puro, feito exclusivamente da noz.",
    destaques: ["fermentação natural", "Brigadeiro de Pistache 100% puro"],
    peso: "Aprox. 985g",
    precoCentavos: 15000,
    imagens: ["/produtos/pistache-inteiro.webp", "/produtos/pistache-corte.webp", "/produtos/pistache-prato.webp"],
  },
  {
    id: "torta-cookie-tradicional",
    grupo: "torta",
    nome: "Torta Cookie Tradicional",
    descricao:
      "Torta Cookie de massa tradicional recheada com Brigadeiro Tradicional e finalizada com gotas de Chocolate meio-amargo.",
    destaques: ["Brigadeiro Tradicional", "Chocolate meio-amargo"],
    peso: "Aprox. 1,1kg",
    precoCentavos: 12500,
    imagens: ["/produtos/torta-tradicional-inteira.jpg", "/produtos/torta-tradicional-fatia.webp"],
  },
  {
    id: "torta-cookie-red-velvet",
    grupo: "torta",
    nome: "Torta Cookie Red-Velvet",
    descricao:
      "Torta Cookie de massa red-velvet recheada com Brigadeiro de Ninho, Geleia de Morango artesanal e finalizada com gotas de Chocolate branco.",
    destaques: ["massa red-velvet", "Brigadeiro de Ninho", "Geleia de Morango artesanal", "Chocolate branco"],
    peso: "Aprox. 1,1kg",
    precoCentavos: 12500,
    imagens: ["/produtos/torta-red-velvet-inteira.webp", "/produtos/torta-red-velvet-fatia.webp"],
  },
];

// Sinal de um pedido: o maior entre o mínimo e a porcentagem do total, arredondado para cima em reais inteiros.
// Ex.: R$ 125 → R$ 70; R$ 275 → R$ 83 (30% = 82,50); R$ 400 → R$ 120.
export function sinalDoPedido(totalCentavos: number) {
  const percentual = Math.ceil((totalCentavos * campanha.sinalPercentual) / 100 / 100) * 100;
  return Math.max(campanha.sinalMinimoCentavos, percentual);
}

export const grupoDoProduto = (produtoId: string) => produtos.find((p) => p.id === produtoId)?.grupo;

// Quanto a cliente paga agora: só o sinal, metade ou tudo. Nunca menos que o sinal.
// Se desistir, o sinal fica com a loja e o que passou dele é devolvido (Luiz, 08/11/2026).
export type OpcaoPagamento = "sinal" | "metade" | "total";
export const nomesOpcoes: Record<OpcaoPagamento, string> = {
  sinal: "Só o sinal",
  metade: "Metade",
  total: "Tudo agora",
};

// Cupom (Luiz, 10/11/2026): o sinal continua sobre o preço cheio; o desconto sai do valor final.
// Ex.: R$ 400 com 15% → sinal R$ 120, valor final R$ 340, restante R$ 220.
// Vale de R$ 250 num pedido de R$ 300 → falta R$ 50, menos que o sinal mínimo: paga os R$ 50 de uma vez.
export const normalizarCupom = (texto: string) => texto.trim().toUpperCase().replace(/\s+/g, "");
// "Parabéns, {nome}!" vira "Parabéns, Henrique!": só o primeiro nome, com a inicial maiúscula
export const primeiroNome = (nome: string) => {
  const primeiro = nome.trim().split(/\s+/)[0] ?? "";
  return primeiro.charAt(0).toLocaleUpperCase("pt-BR") + primeiro.slice(1).toLocaleLowerCase("pt-BR");
};
export const mensagemDoCupom = (mensagem: string, nome: string) => mensagem.replaceAll("{nome}", primeiroNome(nome));
// Cupom em porcentagem (até 100%) ou em reais (vale), pedido do Luiz em 18/11/2026.
// Porcentagem: o sinal continua sobre o preço cheio (regra de 10/11). Valor em reais: o sinal é sobre o que falta.
// Em qualquer caso a cliente nunca paga mais que o valor final; se o cupom cobre tudo, não há pagamento.
export type RegraCupom = { percentual: number | null; valor_centavos: number | null };

export function descontoDoCupom(totalCentavos: number, regra: RegraCupom | null) {
  if (!regra) return 0;
  if (regra.valor_centavos != null) return Math.min(totalCentavos, regra.valor_centavos);
  return Math.min(totalCentavos, Math.round((totalCentavos * (regra.percentual ?? 0)) / 100));
}

// "15% de desconto" ou "R$ 250,00 de desconto"
export const descricaoDoCupom = (regra: RegraCupom) =>
  regra.valor_centavos != null
    ? `${(regra.valor_centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} de desconto`
    : `${regra.percentual}% de desconto`;

// Sinal do pedido com o cupom: 0 quando o cupom cobre tudo, e nunca mais que o valor final
export function sinalComCupom(totalCentavos: number, regra: RegraCupom | null = null) {
  const final = totalCentavos - descontoDoCupom(totalCentavos, regra);
  if (final <= 0) return 0;
  const base = regra?.valor_centavos != null ? final : totalCentavos;
  return Math.min(final, sinalDoPedido(base));
}

export function valorDaOpcao(opcao: OpcaoPagamento, totalCentavos: number, regra: RegraCupom | null = null) {
  const final = totalCentavos - descontoDoCupom(totalCentavos, regra);
  const sinal = sinalComCupom(totalCentavos, regra);
  if (final <= 0) return 0;
  if (opcao === "total") return final;
  if (opcao === "metade") return Math.max(sinal, Math.min(final, Math.ceil(final / 2 / 100) * 100));
  return sinal;
}

// Opções que fazem sentido para o pedido: "Metade" some se não passar do sinal (ex.: uma torta de R$ 125).
// Se o sinal já é tudo o que falta, sobra só "Tudo agora"; se o cupom cobre tudo, não há opção (nada a pagar).
export function opcoesDePagamento(totalCentavos: number, regra: RegraCupom | null = null) {
  const final = totalCentavos - descontoDoCupom(totalCentavos, regra);
  const sinal = sinalComCupom(totalCentavos, regra);
  if (final <= 0) return [];
  if (sinal >= final) return [{ opcao: "total" as const, centavos: final }];
  return (["sinal", "metade", "total"] as const)
    .map((opcao) => ({ opcao, centavos: valorDaOpcao(opcao, totalCentavos, regra) }))
    .filter(
      ({ opcao, centavos }) => opcao === "sinal" || (centavos > sinal && (opcao === "total" || centavos < final)),
    );
}
