// De onde veio a cliente (pedido do Luiz, 27/11/2026).
// 1. Link especial (?origem=instagram-bio, ou utm_source dos anúncios): certo, e vale mais que tudo.
// 2. Sem link especial: palpite pelo navegador do app (Instagram, Facebook, TikTok) ou pelo site anterior (Google).
// 3. Nada disso: "direto" (link normal, digitado ou mandado pelo WhatsApp sem o final).
// Fica guardado no navegador por 30 dias, para valer mesmo se ela voltar depois para finalizar.

export type Origem = { valor: string; certa: boolean };

const chave = "origem";
const validadeMs = 30 * 24 * 60 * 60 * 1000;

// "Instagram Bio" -> "instagram-bio"
export function slugOrigem(texto: string) {
  return texto
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/, "");
}

function palpite(): string | null {
  const agente = navigator.userAgent;
  if (/Instagram/i.test(agente)) return "instagram";
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(agente)) return "facebook";
  if (/musical_ly|BytedanceWebview|TikTok/i.test(agente)) return "tiktok";
  let site = "";
  try {
    site = document.referrer ? new URL(document.referrer).hostname : "";
  } catch {}
  if (/(^|\.)instagram\.com$/.test(site)) return "instagram";
  if (/(^|\.)facebook\.com$|(^|\.)fb\.com$/.test(site)) return "facebook";
  if (/(^|\.)tiktok\.com$/.test(site)) return "tiktok";
  if (/(^|\.)google\.[a-z.]+$/.test(site)) return "google";
  return null;
}

function lerGuardada(): Origem | null {
  try {
    const salvo = JSON.parse(localStorage.getItem(chave) ?? "null");
    if (!salvo || typeof salvo.valor !== "string" || Date.now() - salvo.em > validadeMs) return null;
    return { valor: salvo.valor, certa: !!salvo.certa };
  } catch {
    return null;
  }
}

function guardar(origem: Origem) {
  try {
    localStorage.setItem(chave, JSON.stringify({ ...origem, em: Date.now() }));
  } catch {}
}

// Avisa o servidor que o link especial foi aberto. Uma vez por visita: recarregar a página não conta de novo.
function contarClique(origem: string) {
  try {
    const marca = `clique:${origem}`;
    if (sessionStorage.getItem(marca)) return;
    sessionStorage.setItem(marca, "1");
  } catch {}
  fetch("/api/origem/clique", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ origem }),
    keepalive: true,
  }).catch(() => {});
}

// Chamado ao abrir qualquer página do site (menos o painel)
export function registrarOrigem() {
  const parametros = new URLSearchParams(location.search);
  const doLink = slugOrigem(parametros.get("origem") ?? parametros.get("utm_source") ?? "");
  if (doLink) {
    guardar({ valor: doLink, certa: true });
    contarClique(doLink);
    return;
  }
  // Já tem uma origem guardada: o palpite não passa por cima dela
  if (lerGuardada()) return;
  const chute = palpite();
  if (chute) guardar({ valor: chute, certa: false });
}

// Vai junto com o pedido
export function origemDoPedido(): Origem {
  return lerGuardada() ?? { valor: "direto", certa: true };
}

// Nome para mostrar no painel
const nomesConhecidos: Record<string, string> = {
  direto: "Direto",
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  google: "Google",
};

export function nomeOrigem(valor: string | null, certa: boolean | null, cadastradas: { slug: string; nome: string }[] = []) {
  if (!valor) return "Não informada";
  const nome =
    cadastradas.find((o) => o.slug === valor)?.nome ??
    nomesConhecidos[valor] ??
    valor.charAt(0).toUpperCase() + valor.slice(1).replace(/-/g, " ");
  return certa === false ? `${nome} (provável)` : nome;
}
