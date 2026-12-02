import { config } from "./config.js";
import { mockSearch } from "./mock.js";
import { parsePhone } from "./phone.js";
import type { PlaceLead, PlacesResult } from "./types.js";
import { consume } from "./usage.js";

const ENDPOINT = "https://places.googleapis.com/v1/places:searchText";

// Pedimos só o necessário: cada campo extra pode mudar a faixa de preço da API.
const FIELD_MASK = [
  "places.id",
  "places.displayName",
  "places.formattedAddress",
  "places.internationalPhoneNumber",
  "places.websiteUri",
  "places.rating",
  "places.userRatingCount",
  "places.googleMapsUri",
  "places.businessStatus",
  "nextPageToken",
].join(",");

export class PlacesError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

interface GooglePlace {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  businessStatus?: string;
}

interface GoogleResponse {
  places?: GooglePlace[];
  nextPageToken?: string;
}

function toLead(p: GooglePlace): PlaceLead {
  const phone = parsePhone(p.internationalPhoneNumber);
  return {
    id: p.id,
    name: p.displayName?.text ?? "Sem nome",
    address: p.formattedAddress ?? "",
    phone: p.internationalPhoneNumber ?? null,
    whatsapp: phone.whatsapp,
    isMobile: phone.isMobile,
    website: p.websiteUri ?? null,
    hasWebsite: Boolean(p.websiteUri),
    rating: p.rating ?? null,
    reviews: p.userRatingCount ?? 0,
    mapsUrl: p.googleMapsUri ?? null,
  };
}

export async function searchPlaces(keyword: string, region: string, pageToken?: string): Promise<PlacesResult> {
  if (config.mockMode) return mockSearch(keyword, region, pageToken);

  if (!config.apiKey) {
    throw new PlacesError("GOOGLE_MAPS_API_KEY não configurada. Veja o README.", 503);
  }
  if (!consume()) {
    throw new PlacesError("Limite diário de buscas atingido (DAILY_REQUEST_LIMIT).", 429);
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": config.apiKey,
      "X-Goog-FieldMask": FIELD_MASK,
    },
    body: JSON.stringify({
      textQuery: `${keyword} em ${region}`,
      languageCode: "pt-BR",
      regionCode: "BR",
      pageSize: 20,
      ...(pageToken ? { pageToken } : {}),
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error("Erro Google Places:", res.status, detail);
    throw new PlacesError(`O Google recusou a busca (código ${res.status}). Confira a chave e a API ativada.`, 502);
  }

  const data = (await res.json()) as GoogleResponse;
  const leads = (data.places ?? []).filter((p) => p.businessStatus !== "CLOSED_PERMANENTLY").map(toLead);
  return { leads, nextPageToken: data.nextPageToken ?? null, mock: false };
}
