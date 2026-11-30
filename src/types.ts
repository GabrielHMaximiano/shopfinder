export interface Lead {
  id: string;
  name: string;
  address: string;
  phone: string | null;
  /** Número só com dígitos, pronto para wa.me (ex.: 5544999991234) */
  whatsapp: string | null;
  /** Celular tem mais chance de ter WhatsApp do que fixo */
  isMobile: boolean;
  website: string | null;
  hasWebsite: boolean;
  rating: number | null;
  reviews: number;
  mapsUrl: string | null;
}

export interface SearchResponse {
  leads: Lead[];
  nextPageToken: string | null;
  mock: boolean;
}

export interface StatusResponse {
  hasKey: boolean;
  mock: boolean;
  usedToday: number;
  dailyLimit: number;
}
