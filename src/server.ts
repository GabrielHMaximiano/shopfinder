import express, { type NextFunction, type Request, type Response } from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { TtlCache } from "./cache.js";
import { config } from "./config.js";
import { PlacesError, searchPlaces } from "./places.js";
import type { SearchResponse, StatusResponse } from "./types.js";
import { usedToday } from "./usage.js";

const app = express();
const cache = new TtlCache<SearchResponse>(config.cacheTtlMs);
const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "public");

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
    const cached = cache.get(key);
    if (cached) {
      res.json(cached);
      return;
    }

    const result = await searchPlaces(keyword, region, pageToken);
    cache.set(key, result);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof PlacesError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Erro interno ao buscar empresas." });
});

app.listen(config.port, () => {
  const mode = config.mockMode ? "MODO DEMONSTRAÇÃO" : config.apiKey ? "Google Places" : "SEM CHAVE DA API";
  console.log(`shopfinder rodando em http://localhost:${config.port} (${mode})`);
});
