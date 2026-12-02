import Database from "better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { STATUSES, type Lead, type LeadStatus, type PlaceLead } from "./types.js";

fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });
const db = new Database(config.dbPath);
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS leads (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  address         TEXT NOT NULL DEFAULT '',
  phone           TEXT,
  whatsapp        TEXT,
  is_mobile       INTEGER NOT NULL DEFAULT 0,
  website         TEXT,
  has_website     INTEGER NOT NULL DEFAULT 0,
  rating          REAL,
  reviews         INTEGER NOT NULL DEFAULT 0,
  maps_url        TEXT,
  keyword         TEXT NOT NULL DEFAULT '',
  region          TEXT NOT NULL DEFAULT '',
  status          TEXT NOT NULL DEFAULT 'novo',
  notes           TEXT NOT NULL DEFAULT '',
  last_contact_at TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_leads_status ON leads(status);
`);

interface Row {
  id: string; name: string; address: string; phone: string | null; whatsapp: string | null;
  is_mobile: number; website: string | null; has_website: number; rating: number | null;
  reviews: number; maps_url: string | null; keyword: string; region: string;
  status: LeadStatus; notes: string; last_contact_at: string | null;
}

const toLead = (r: Row): Lead => ({
  id: r.id, name: r.name, address: r.address, phone: r.phone, whatsapp: r.whatsapp,
  isMobile: Boolean(r.is_mobile), website: r.website, hasWebsite: Boolean(r.has_website),
  rating: r.rating, reviews: r.reviews, mapsUrl: r.maps_url, keyword: r.keyword, region: r.region,
  status: r.status, notes: r.notes, lastContactAt: r.last_contact_at,
});

const upsert = db.prepare(`
INSERT INTO leads (id, name, address, phone, whatsapp, is_mobile, website, has_website, rating, reviews, maps_url, keyword, region, created_at, updated_at)
VALUES (@id, @name, @address, @phone, @whatsapp, @isMobile, @website, @hasWebsite, @rating, @reviews, @mapsUrl, @keyword, @region, @now, @now)
ON CONFLICT(id) DO UPDATE SET
  name = excluded.name, address = excluded.address, phone = excluded.phone, whatsapp = excluded.whatsapp,
  is_mobile = excluded.is_mobile, website = excluded.website, has_website = excluded.has_website,
  rating = excluded.rating, reviews = excluded.reviews, maps_url = excluded.maps_url, updated_at = excluded.updated_at
`);

/** Grava os resultados da busca. Status e anotações de leads que já existem são preservados. */
export const saveSearchResults = db.transaction((leads: PlaceLead[], keyword: string, region: string): void => {
  const now = new Date().toISOString();
  for (const l of leads) {
    upsert.run({
      id: l.id, name: l.name, address: l.address, phone: l.phone, whatsapp: l.whatsapp,
      isMobile: l.isMobile ? 1 : 0, website: l.website, hasWebsite: l.hasWebsite ? 1 : 0,
      rating: l.rating, reviews: l.reviews, mapsUrl: l.mapsUrl, keyword, region, now,
    });
  }
});

/** Busca leads pelos ids, mantendo a ordem recebida. */
export function getLeadsByIds(ids: string[]): Lead[] {
  if (!ids.length) return [];
  const rows = db.prepare(`SELECT * FROM leads WHERE id IN (${ids.map(() => "?").join(",")})`).all(...ids) as Row[];
  const byId = new Map(rows.map((r) => [r.id, toLead(r)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Todos os leads salvos: sem site primeiro, depois por número de avaliações. */
export function listLeads(): Lead[] {
  const rows = db.prepare("SELECT * FROM leads ORDER BY has_website ASC, reviews DESC, name ASC").all() as Row[];
  return rows.map(toLead);
}

export function isStatus(value: unknown): value is LeadStatus {
  return typeof value === "string" && (STATUSES as readonly string[]).includes(value);
}

export function updateLead(id: string, patch: { status?: LeadStatus; notes?: string }): Lead | null {
  const sets: string[] = [];
  const params: Record<string, unknown> = { id, now: new Date().toISOString() };
  if (patch.status !== undefined) {
    sets.push("status = @status");
    params.status = patch.status;
    if (patch.status === "contatado") sets.push("last_contact_at = @now");
  }
  if (patch.notes !== undefined) {
    sets.push("notes = @notes");
    params.notes = patch.notes.slice(0, 2000);
  }
  if (!sets.length) return getLeadsByIds([id])[0] ?? null;
  db.prepare(`UPDATE leads SET ${sets.join(", ")}, updated_at = @now WHERE id = @id`).run(params);
  return getLeadsByIds([id])[0] ?? null;
}

/** Chamado ao clicar em WhatsApp: registra o contato e sai de "novo" para "contatado". */
export function markContacted(id: string): Lead | null {
  const now = new Date().toISOString();
  db.prepare(
    "UPDATE leads SET last_contact_at = @now, updated_at = @now, status = CASE WHEN status = 'novo' THEN 'contatado' ELSE status END WHERE id = @id",
  ).run({ id, now });
  return getLeadsByIds([id])[0] ?? null;
}
