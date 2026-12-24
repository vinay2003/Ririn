export const COUPLE_CONFIG = {
  anniversaryIso: "2026-11-16",
  displayDate: "16 Nov 2026",
  husband: "Vinay",
  wife: "Ririn",
  title: "Untuk Ririn, Istriku Tersayang 💛",
} as const;

export function getDaysTogetherInfo(
  now = new Date(),
  anniversaryIso: string = COUPLE_CONFIG.anniversaryIso,
  displayDate: string = COUPLE_CONFIG.displayDate
): {
  days: number;
  labelId: string;
  labelEn: string;
} {
  const [y, m, d] = anniversaryIso.split("-").map(Number);
  const startUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const diffDays = Math.floor((todayUtc - startUtc) / (24 * 60 * 60 * 1000));

  if (diffDays === 0) {
    return {
      days: 0,
      labelId: "Hari Pernikahan Kita 💛",
      labelEn: "Our Wedding Day 💛",
    };
  }
  if (diffDays > 0) {
    return {
      days: diffDays,
      labelId: `Hari ke-${diffDays} bersama 💛`,
      labelEn: `Day ${diffDays} together 💛`,
    };
  }
  const remain = Math.abs(diffDays);
  return {
    days: remain,
    labelId: `${remain} hari menuju ${displayDate} 💛`,
    labelEn: `${remain} days to ${displayDate} 💛`,
  };
}
