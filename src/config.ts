import "dotenv/config";
import path from "node:path";

const mockMode = process.env.MOCK_MODE === "true";
const dataDir = path.resolve(process.env.DATA_DIR ?? "data");

export const config = {
  port: Number(process.env.PORT ?? 3000),
  apiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() ?? "",
  mockMode,
  dailyLimit: Number(process.env.DAILY_REQUEST_LIMIT ?? 100),
  cacheTtlMs: Number(process.env.CACHE_TTL_MINUTES ?? 60) * 60_000,
  // Dados fictícios ficam em outro arquivo para não misturar com leads reais.
  dbPath: path.join(dataDir, mockMode ? "shopfinder.mock.db" : "shopfinder.db"),
};
