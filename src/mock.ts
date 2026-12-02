import type { PlaceLead, PlacesResult } from "./types.js";

const SUFFIXES = ["Central", "do Zé", "Premium", "Bairro Alto", "Express", "Dona Maria", "Style", "Nova Era"];

/** Dados FICTÍCIOS para testar a interface sem gastar a API. */
export function mockSearch(keyword: string, region: string, pageToken?: string): PlacesResult {
  const page = pageToken ? Number(pageToken.replace("mock-", "")) : 1;
  const label = keyword.charAt(0).toUpperCase() + keyword.slice(1);

  const leads: PlaceLead[] = SUFFIXES.map((suffix, i) => {
    const n = (page - 1) * SUFFIXES.length + i + 1;
    const hasWebsite = n % 3 === 0;
    const mobile = n % 4 !== 0;
    const number = mobile ? `5544900000${String(n).padStart(3, "0")}` : `554430000${String(n).padStart(3, "0")}`;
    return {
      id: `mock-${page}-${i}`,
      name: `${label} ${suffix}`,
      address: `Rua Exemplo, ${n * 10} - ${region}`,
      phone: `+${number}`,
      whatsapp: number,
      isMobile: mobile,
      website: hasWebsite ? `https://exemplo${n}.com.br` : null,
      hasWebsite,
      rating: Math.round((3.8 + (n % 12) / 10) * 10) / 10,
      reviews: 12 + n * 7,
      mapsUrl: `https://www.google.com/maps/search/${encodeURIComponent(label + " " + region)}`,
    };
  });

  return { leads, nextPageToken: page < 2 ? `mock-${page + 1}` : null, mock: true };
}
