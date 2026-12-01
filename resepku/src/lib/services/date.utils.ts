export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayDateString(): string {
  return formatDateISO(new Date());
}

export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return formatDateISO(dt);
}

export function getWeekStartDateString(referenceDateStr?: string): string {
  const base = referenceDateStr
    ? (() => {
        const [y, m, d] = referenceDateStr.split("-").map(Number);
        return new Date(y, m - 1, d);
      })()
    : new Date();

  const dayOfWeek = base.getDay(); // 0 (Min) - 6 (Sab)
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  base.setDate(base.getDate() + diffToMonday);
  return formatDateISO(base);
}
