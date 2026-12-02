import { STATUSES, STATUS_LABELS, type Lead, type LeadStatus, type SearchResponse, type StatusResponse } from "../types.js";

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const KEY_SETTINGS = "shopfinder:settings";
const DEFAULT_TEMPLATE =
  "Olá, tudo bem? Aqui é {meu_nome}. Vi a {nome} no Google e percebi que vocês ainda não têm um site. " +
  "Eu trabalho com {servico} para {categoria} e posso mostrar um exemplo de como isso traria mais clientes. Posso te enviar?";

interface Settings { me: string; service: string; template: string }
type Mode = "search" | "saved";

function readSettings(): Partial<Settings> {
  try { return JSON.parse(localStorage.getItem(KEY_SETTINGS) ?? "{}") as Partial<Settings>; } catch { return {}; }
}
function writeSettings(): void {
  try { localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings)); } catch { /* armazenamento indisponível */ }
}

const settings: Settings = { me: "", service: "criação de sites", template: DEFAULT_TEMPLATE, ...readSettings() };
let mode: Mode = "search";
let searchLeads: Lead[] = [];
let savedLeads: Lead[] = [];
let nextPageToken: string | null = null;
let query = { keyword: "", region: "" };

const els = {
  form: $<HTMLFormElement>("form"), keyword: $<HTMLInputElement>("keyword"), region: $<HTMLInputElement>("region"),
  go: $<HTMLButtonElement>("go"), me: $<HTMLInputElement>("me"), service: $<HTMLInputElement>("service"),
  template: $<HTMLTextAreaElement>("template"), list: $<HTMLUListElement>("list"), status: $("status"),
  count: $("count"), more: $<HTMLButtonElement>("more"), banner: $("banner"),
  fNoSite: $<HTMLInputElement>("fNoSite"), fMobile: $<HTMLInputElement>("fMobile"),
  fStatus: $<HTMLSelectElement>("fStatus"), fText: $<HTMLInputElement>("fText"),
  tabSearch: $<HTMLButtonElement>("tabSearch"), tabSaved: $<HTMLButtonElement>("tabSaved"),
};

els.me.value = settings.me;
els.service.value = settings.service;
els.template.value = settings.template;
for (const s of STATUSES) els.fStatus.append(new Option(STATUS_LABELS[s], s));

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = (await res.json()) as T & { error?: string };
  if (!res.ok) throw new Error(data.error ?? "Erro na requisição.");
  return data;
}
const send = (method: string, body?: unknown): RequestInit => ({
  method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body),
});

function showError(err: unknown): void {
  els.status.className = "status err";
  els.status.textContent = err instanceof Error ? err.message : "Algo deu errado.";
}

/** Atualiza o lead nas duas listas (busca e salvos), que podem ter objetos separados. */
function patchLocal(id: string, patch: Partial<Lead>): void {
  for (const list of [searchLeads, savedLeads]) {
    const lead = list.find((l) => l.id === id);
    if (lead) Object.assign(lead, patch);
  }
}

function fillTemplate(lead: Lead): string {
  return settings.template
    .replaceAll("{nome}", lead.name)
    .replaceAll("{categoria}", lead.keyword || query.keyword || "negócios locais")
    .replaceAll("{meu_nome}", settings.me || "[seu nome]")
    .replaceAll("{servico}", settings.service);
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function renderLead(lead: Lead): HTMLLIElement {
  const li = el("li", "lead" + (lead.status === "sem_interesse" ? " contacted" : ""));

  const info = el("div");
  const title = el("div", "name", lead.name);
  title.append(el("span", "tag " + (lead.hasWebsite ? "hassite" : "nosite"), lead.hasWebsite ? "tem site" : "sem site"));
  const rating = lead.rating ? ` · ★ ${lead.rating.toFixed(1)} (${lead.reviews})` : "";
  info.append(title, el("div", "meta", lead.address), el("div", "meta", `${lead.phone ?? "sem telefone"}${rating}`));
  if (lead.lastContactAt) {
    info.append(el("div", "meta", `Último contato: ${new Date(lead.lastContactAt).toLocaleDateString("pt-BR")}`));
  }

  const actions = el("div", "actions");
  const select = el("select");
  select.setAttribute("aria-label", `Status de ${lead.name}`);
  for (const s of STATUSES) select.append(new Option(STATUS_LABELS[s], s, false, s === lead.status));
  select.addEventListener("change", () => {
    const status = select.value as LeadStatus;
    api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(lead.id)}`, send("PATCH", { status }))
      .then(({ lead: saved }) => { patchLocal(lead.id, saved); render(); })
      .catch(showError);
  });
  actions.append(select);

  if (lead.mapsUrl) {
    const maps = el("a", "ghost wa", "Maps");
    maps.href = lead.mapsUrl; maps.target = "_blank"; maps.rel = "noopener";
    actions.append(maps);
  }
  const wa = el("a", "wa", lead.status === "novo" ? "WhatsApp" : "Enviar de novo");
  if (lead.whatsapp && lead.isMobile) {
    wa.href = `https://wa.me/${lead.whatsapp}?text=${encodeURIComponent(fillTemplate(lead))}`;
    wa.target = "_blank"; wa.rel = "noopener";
    wa.addEventListener("click", () => {
      api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(lead.id)}/contacted`, send("POST"))
        .then(({ lead: saved }) => { patchLocal(lead.id, saved); setTimeout(render, 300); })
        .catch(showError);
    });
  } else {
    wa.textContent = "Sem celular";
    wa.setAttribute("aria-disabled", "true");
  }
  actions.append(wa);

  const details = el("details");
  details.append(el("summary", undefined, lead.notes ? "Anotações •" : "Anotações"));
  const notes = el("textarea");
  notes.value = lead.notes;
  notes.placeholder = "Ex.: falei com o dono, pediu orçamento para sexta.";
  notes.addEventListener("change", () => {
    api<{ lead: Lead }>(`/api/leads/${encodeURIComponent(lead.id)}`, send("PATCH", { notes: notes.value }))
      .then(({ lead: saved }) => { patchLocal(lead.id, { notes: saved.notes }); els.status.textContent = ""; })
      .catch(showError);
  });
  details.append(notes);

  li.append(info, actions, details);
  return li;
}

function render(): void {
  const all = mode === "search" ? searchLeads : savedLeads;
  const text = els.fText.value.trim().toLowerCase();
  const visible = all.filter((l) =>
    (!els.fNoSite.checked || !l.hasWebsite) &&
    (!els.fMobile.checked || l.isMobile) &&
    (els.fStatus.value === "all" || l.status === els.fStatus.value) &&
    (mode === "search" || !text || `${l.name} ${l.address} ${l.notes}`.toLowerCase().includes(text)));

  els.count.textContent = `${visible.length} de ${all.length} empresas`;
  els.list.replaceChildren();
  if (!visible.length) {
    const msg = all.length ? "Nenhuma empresa com esses filtros."
      : mode === "search" ? "Faça uma busca para ver as empresas aqui." : "Nenhum lead salvo ainda. As buscas ficam salvas automaticamente.";
    els.list.append(el("li", "empty", msg));
  }
  for (const lead of visible) els.list.append(renderLead(lead));
  els.more.hidden = mode !== "search" || !nextPageToken;
}

async function search(append: boolean): Promise<void> {
  const params = new URLSearchParams({ keyword: query.keyword, region: query.region });
  if (append && nextPageToken) params.set("pageToken", nextPageToken);

  els.go.disabled = true; els.more.disabled = true;
  els.status.className = "status";
  els.status.textContent = "Buscando…";
  try {
    const data = await api<SearchResponse>(`/api/search?${params}`);
    searchLeads = append ? [...searchLeads, ...data.leads] : data.leads;
    nextPageToken = data.nextPageToken;
    els.status.textContent = "";
  } catch (err) {
    showError(err);
  } finally {
    els.go.disabled = false; els.more.disabled = false;
    render();
  }
}

async function loadSaved(): Promise<void> {
  els.status.className = "status";
  els.status.textContent = "Carregando…";
  try {
    savedLeads = (await api<{ leads: Lead[] }>("/api/leads")).leads;
    els.status.textContent = "";
  } catch (err) {
    showError(err);
  }
  render();
}

function setMode(next: Mode): void {
  mode = next;
  els.tabSearch.setAttribute("aria-pressed", String(next === "search"));
  els.tabSaved.setAttribute("aria-pressed", String(next === "saved"));
  els.form.hidden = next === "saved";
  els.fText.hidden = next === "search";
  els.status.textContent = "";
  if (next === "saved") void loadSaved(); else render();
}

els.tabSearch.addEventListener("click", () => setMode("search"));
els.tabSaved.addEventListener("click", () => setMode("saved"));

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  query = { keyword: els.keyword.value.trim(), region: els.region.value.trim() };
  nextPageToken = null;
  void search(false);
});
els.more.addEventListener("click", () => void search(true));

for (const [input, key] of [[els.me, "me"], [els.service, "service"], [els.template, "template"]] as const) {
  input.addEventListener("input", () => { settings[key] = input.value; writeSettings(); });
}
for (const f of [els.fNoSite, els.fMobile, els.fStatus]) f.addEventListener("change", render);
els.fText.addEventListener("input", render);

async function showStatus(): Promise<void> {
  try {
    const s = await api<StatusResponse>("/api/status");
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
