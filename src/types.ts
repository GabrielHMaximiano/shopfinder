export const STATUSES = ["novo", "contatado", "respondeu", "reuniao", "fechado", "sem_interesse"] as const;
export type LeadStatus = (typeof STATUSES)[number];

export const STATUS_LABELS: Record<LeadStatus, string> = {
  novo: "Novo",
  contatado: "Contatado",
  respondeu: "Respondeu",
  reuniao: "Reunião marcada",
  fechado: "Fechado",
  sem_interesse: "Sem interesse",
};

/** Dados que vêm do Google Maps. */
export interface PlaceLead {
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

/** Lead salvo no banco: dados do Maps + seu acompanhamento. */
export interface Lead extends PlaceLead {
  status: LeadStatus;
  notes: string;
  lastContactAt: string | null;
  keyword: string;
  region: string;
}

export interface PlacesResult {
  leads: PlaceLead[];
  nextPageToken: string | null;
  mock: boolean;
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
