const DAY: Intl.DateTimeFormatOptions = { day: "2-digit", month: "2-digit", year: "numeric" };

export const day = (value: string, timeZone?: string) =>
  new Date(value).toLocaleDateString("pt-BR", { ...DAY, timeZone });

export const moment = (value: string, timeZone?: string) =>
  new Date(value).toLocaleString("pt-BR", { ...DAY, hour: "2-digit", minute: "2-digit", timeZone });
