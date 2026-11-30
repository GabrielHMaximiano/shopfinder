export interface PhoneInfo {
  whatsapp: string | null;
  isMobile: boolean;
}

/** Converte "+55 44 99999-1234" em dígitos e detecta se parece celular (Brasil). */
export function parsePhone(international?: string | null): PhoneInfo {
  const digits = (international ?? "").replace(/\D/g, "");
  if (!digits) return { whatsapp: null, isMobile: false };

  if (digits.startsWith("55")) {
    const local = digits.slice(2); // DDD + número
    const isMobile = local.length === 11 && local[2] === "9";
    return { whatsapp: digits, isMobile };
  }
  return { whatsapp: digits, isMobile: true };
}
