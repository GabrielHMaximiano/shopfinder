import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TtlCache } from "./cache.js";
import { config } from "./config.js";
import { getLeadsByIds, isStatus, listLeads, markContacted, saveSearchResults, updateLead } from "./db.js";
import { PlacesError, searchPlaces } from "./places.js";
import type { PlacesResult, SearchResponse, StatusResponse } from "./types.js";
import { usedToday } from "./usage.js";

const app = express();
const cache = new TtlCache<PlacesResult>(config.cacheTtlMs);
const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

app.use(express.json({ limit: "20kb" }));
app.use(express.static(publicDir));

app.get("/api/status", (_req, res) => {
  const status: StatusResponse = {
    hasKey: Boolean(config.apiKey),
    mock: config.mockMode,
    usedToday: usedToday(),
    dailyLimit: config.dailyLimit,
  };
  res.json(status);
});

app.get("/api/search", async (req, res, next) => {
  try {
    const keyword = String(req.query.keyword ?? "").trim().slice(0, 80);
    const region = String(req.query.region ?? "").trim().slice(0, 80);
    const pageToken = req.query.pageToken ? String(req.query.pageToken) : undefined;

    if (!keyword || !region) {
      res.status(400).json({ error: "Informe a palavra-chave e a região." });
      return;
    }

    const key = `${keyword.toLowerCase()}|${region.toLowerCase()}|${pageToken ?? ""}`;
    let result = cache.get(key);
    if (!result) {
      result = await searchPlaces(keyword, region, pageToken);
      cache.set(key, result);
    }

    // Grava no banco (preservando status/anotações) e devolve já com o acompanhamento.
    saveSearchResults(result.leads, keyword, region);
    const body: SearchResponse = {
      leads: getLeadsByIds(result.leads.map((l) => l.id)),
      nextPageToken: result.nextPageToken,
      mock: result.mock,
    };
    res.json(body);
  } catch (err) {
    next(err);
  }
});

app.get("/api/leads", (_req, res) => {
  res.json({ leads: listLeads() });
});

app.patch("/api/leads/:id", (req, res) => {
  const { status, notes } = (req.body ?? {}) as { status?: unknown; notes?: unknown };
  if (status !== undefined && !isStatus(status)) {
    res.status(400).json({ error: "Status inválido." });
    return;
  }
  if (notes !== undefined && typeof notes !== "string") {
    res.status(400).json({ error: "Anotação inválida." });
    return;
  }
  const lead = updateLead(req.params.id, { status, notes });
  if (!lead) {
    res.status(404).json({ error: "Lead não encontrado." });
    return;
  }
  res.json({ lead });
});

app.post("/api/leads/:id/contacted", (req, res) => {
  const lead = markContacted(req.params.id);
  if (!lead) {
    res.status(404).json({ error: "Lead não encontrado." });
    return;
  }
  res.json({ lead });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof PlacesError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Erro interno." });
});

app.listen(config.port, () => {
  const mode = config.mockMode ? "MODO DEMONSTRAÇÃO" : config.apiKey ? "Google Places" : "SEM CHAVE DA API";
  console.log(`shopfinder rodando em http://localhost:${config.port} (${mode})`);
  console.log(`Banco de dados: ${config.dbPath}`);
});
