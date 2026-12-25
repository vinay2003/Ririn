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

export interface MilestoneCountdownInfo {
  isUpcomingWedding: boolean;
  daysFromAnniversary: number;
  nextYearlyDateIso: string;
  daysUntilNextYearly: number;
  yearProgressPct: number;
  nextMonthlyDateIso: string;
  daysUntilNextMonthly: number;
}

/**
 * Computes exact UTC day counts and progress toward the next yearly and monthly
 * anniversary milestones for any couple profile.
 */
export function getMilestoneCountdown(
  now = new Date(),
  anniversaryIso: string = COUPLE_CONFIG.anniversaryIso
): MilestoneCountdownInfo {
  const [ay, am, ad] = anniversaryIso.split("-").map(Number);
  const startUtc = Date.UTC(ay, am - 1, ad);
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate()
  );
  const DAY_MS = 24 * 60 * 60 * 1000;
  const diffDays = Math.floor((todayUtc - startUtc) / DAY_MS);

  // Next yearly anniversary
  let nextYear = now.getUTCFullYear();
  let nextYearlyUtc = Date.UTC(nextYear, am - 1, ad);
  if (nextYearlyUtc <= todayUtc) {
    nextYear += 1;
    nextYearlyUtc = Date.UTC(nextYear, am - 1, ad);
  }
  const prevYearlyUtc = Date.UTC(nextYear - 1, am - 1, ad);
  const spanDays = Math.max(1, Math.round((nextYearlyUtc - prevYearlyUtc) / DAY_MS));
  const elapsedDays = Math.max(0, Math.round((todayUtc - prevYearlyUtc) / DAY_MS));
  const daysUntilNextYearly = Math.max(0, Math.round((nextYearlyUtc - todayUtc) / DAY_MS));
  const yearProgressPct =
    diffDays < 0
      ? Math.max(0, Math.min(100, Math.round(((365 - Math.min(365, Math.abs(diffDays))) / 365) * 100)))
      : Math.max(0, Math.min(100, Math.round((elapsedDays / spanDays) * 100)));

  // Next monthly anniversary day-of-month
  let mYear = now.getUTCFullYear();
  let mMonth = now.getUTCMonth();
  const clampDay = (y: number, m: number, d: number) =>
    Math.min(d, new Date(Date.UTC(y, m + 1, 0)).getUTCDate());
  let nextMonthlyUtc = Date.UTC(mYear, mMonth, clampDay(mYear, mMonth, ad));
  if (nextMonthlyUtc <= todayUtc) {
    mMonth += 1;
    if (mMonth > 11) {
      mMonth = 0;
      mYear += 1;
    }
    nextMonthlyUtc = Date.UTC(mYear, mMonth, clampDay(mYear, mMonth, ad));
  }
  const daysUntilNextMonthly = Math.max(0, Math.round((nextMonthlyUtc - todayUtc) / DAY_MS));

  return {
    isUpcomingWedding: diffDays < 0,
    daysFromAnniversary: Math.abs(diffDays),
    nextYearlyDateIso: new Date(nextYearlyUtc).toISOString().slice(0, 10),
    daysUntilNextYearly,
    yearProgressPct,
    nextMonthlyDateIso: new Date(nextMonthlyUtc).toISOString().slice(0, 10),
    daysUntilNextMonthly,
  };
}
