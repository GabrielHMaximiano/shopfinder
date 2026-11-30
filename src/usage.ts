import { config } from "./config.js";

let day = new Date().toDateString();
let count = 0;

function rollDay(): void {
  const today = new Date().toDateString();
  if (today !== day) {
    day = today;
    count = 0;
  }
}

export function usedToday(): number {
  rollDay();
  return count;
}

/** Registra uma chamada paga ao Google. Retorna false se passou do limite diário. */
export function consume(): boolean {
  rollDay();
  if (count >= config.dailyLimit) return false;
  count++;
  return true;
}
