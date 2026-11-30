import "dotenv/config";

export const config = {
  port: Number(process.env.PORT ?? 3000),
  apiKey: process.env.GOOGLE_MAPS_API_KEY?.trim() ?? "",
  mockMode: process.env.MOCK_MODE === "true",
  dailyLimit: Number(process.env.DAILY_REQUEST_LIMIT ?? 100),
  cacheTtlMs: Number(process.env.CACHE_TTL_MINUTES ?? 60) * 60_000,
};
