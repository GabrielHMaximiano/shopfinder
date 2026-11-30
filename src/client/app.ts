import type { Lead, SearchResponse, StatusResponse } from "../types.js";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const KEY_CONTACTED = "shopfinder:contacted";
const KEY_SETTINGS = "shopfinder:settings";
const DEFAULT_TEMPLATE =
  "Olá, tudo bem? Aqui é {meu_nome}. Vi a {nome} no Google e percebi que vocês ainda não têm um site. " +
  "Eu trabalho com {servico} para {categoria} e posso mostrar um exemplo de como isso traria mais clientes. Posso te enviar?";

interface Settings { me: string; service: string; template: string }

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function writeJson(key: string, value: unknown): void {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* armazenamento indisponível */ }
}

const settings: Settings = { me: "", service: "criação de sites", template: DEFAULT_TEMPLATE, ...readJson<Partial<Settings>>(KEY_SETTINGS, {}) };
const contacted = new Set<string>(readJson<string[]>(KEY_CONTACTED, []));
let leads: Lead[] = [];
let nextPageToken: string | null = null;
let query = { keyword: "", region: "" };

const els = {
  form: $<HTMLFormElement>("form"), keyword: $<HTMLInputElement>("keyword"), region: $<HTMLInputElement>("region"),
  go: $<HTMLButtonElement>("go"), me: $<HTMLInputElement>("me"), service: $<HTMLInputElement>("service"),
  template: $<HTMLTextAreaElement>("template"), list: $<HTMLUListElement>("list"), status: $("status"),
  count: $("count"), more: $<HTMLButtonElement>("more"), banner: $("banner"),
  fNoSite: $<HTMLInputElement>("fNoSite"), fMobile: $<HTMLInputElement>("fMobile"), fHide: $<HTMLInputElement>("fHide"),
};

els.me.value = settings.me;
els.service.value = settings.service;
els.template.value = settings.template;

function fillTemplate(lead: Lead): string {
  return settings.template
    .replaceAll("{nome}", lead.name)
    .replaceAll("{categoria}", query.keyword || "negócios locais")
    .replaceAll("{meu_nome}", settings.me || "[seu nome]")
    .replaceAll("{servico}", settings.service);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function render(): void {
  const visible = leads.filter((l) =>
    (!els.fNoSite.checked || !l.hasWebsite) &&
    (!els.fMobile.checked || l.isMobile) &&
    (!els.fHide.checked || !contacted.has(l.id)));

  els.count.textContent = `${visible.length} de ${leads.length} empresas`;
  els.list.replaceChildren();

  if (!visible.length) {
    els.list.append(el("li", "empty", leads.length ? "Nenhuma empresa com esses filtros." : "Faça uma busca para ver as empresas aqui."));
  }

  for (const lead of visible) {
    const li = el("li", "lead" + (contacted.has(lead.id) ? " contacted" : ""));
    const info = el("div");
    const title = el("div", "name", lead.name);
    title.append(el("span", "tag " + (lead.hasWebsite ? "hassite" : "nosite"), lead.hasWebsite ? "tem site" : "sem site"));
    const rating = lead.rating ? ` · ★ ${lead.rating.toFixed(1)} (${lead.reviews})` : "";
    info.append(title, el("div", "meta", lead.address), el("div", "meta", `${lead.phone ?? "sem telefone"}${rating}`));

    const actions = el("div", "actions");
    if (lead.mapsUrl) {
      const maps = el("a", "ghost wa", "Maps");
      maps.href = lead.mapsUrl; maps.target = "_blank"; maps.rel = "noopener";
      actions.append(maps);
    }
    const wa = el("a", "wa", contacted.has(lead.id) ? "Enviar de novo" : "WhatsApp");
    if (lead.whatsapp && lead.isMobile) {
      wa.href = `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(fillTemplate(lead))}`;
      wa.target = "_blank"; wa.rel = "noopener";
      wa.addEventListener("click", () => {
        contacted.add(lead.id);
        writeJson(KEY_CONTACTED, [...contacted]);
        setTimeout(render, 300);
      });
    } else {
      wa.textContent = "Sem celular";
      wa.setAttribute("aria-disabled", "true");
    }
    actions.append(wa);
    li.append(info, actions);
    els.list.append(li);
  }
  els.more.hidden = !nextPageToken;
}

async function search(append: boolean): Promise<void> {
  const params = new URLSearchParams({ keyword: query.keyword, region: query.region });
  if (append && nextPageToken) params.set("pageToken", nextPageToken);

  els.go.disabled = true; els.more.disabled = true;
  els.status.className = "status";
  els.status.textContent = "Buscando…";
  try {
    const res = await fetch(`/api/search?${params}`);
    const data = (await res.json()) as SearchResponse & { error?: string };
    if (!res.ok) throw new Error(data.error ?? "Erro na busca.");
    leads = append ? [...leads, ...data.leads] : data.leads;
    nextPageToken = data.nextPageToken;
    els.status.textContent = "";
  } catch (err) {
    els.status.className = "status err";
    els.status.textContent = err instanceof Error ? err.message : "Erro na busca.";
  } finally {
    els.go.disabled = false; els.more.disabled = false;
    render();
  }
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  query = { keyword: els.keyword.value.trim(), region: els.region.value.trim() };
  nextPageToken = null;
  void search(false);
});
els.more.addEventListener("click", () => void search(true));

for (const [input, key] of [[els.me, "me"], [els.service, "service"], [els.template, "template"]] as const) {
  input.addEventListener("input", () => {
    settings[key] = input.value;
    writeJson(KEY_SETTINGS, settings);
    render();
  });
}
for (const f of [els.fNoSite, els.fMobile, els.fHide]) f.addEventListener("change", render);

async function showStatus(): Promise<void> {
  try {
    const s = (await (await fetch("/api/status")).json()) as StatusResponse;
    if (s.mock) {
      els.banner.textContent = "Modo demonstração: as empresas e telefones são fictícios. Não envie mensagens reais.";
    } else if (!s.hasKey) {
      els.banner.textContent = "Chave do Google não configurada. Adicione GOOGLE_MAPS_API_KEY no arquivo .env (veja o README).";
    } else return;
    els.banner.style.display = "block";
  } catch { /* servidor offline */ }
}

void showStatus();
render();
