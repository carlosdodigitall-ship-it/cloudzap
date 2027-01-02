export const TRIAL_DAYS = 7;
const DAY_MS = 86_400_000;
/** Dias inteiros restantes a partir da data do servidor: qualquer fração conta como dia em curso. */
export function trialDaysLeft(trialEndsAt: string | null, now = new Date()) {
  if (!trialEndsAt) return null;
  const end = new Date(trialEndsAt).getTime();
  if (!Number.isFinite(end)) return null;
  return Math.max(0, Math.ceil((end - now.getTime()) / DAY_MS));
}
export function isTrialExpired(trialEndsAt: string | null, now = new Date()) {
  if (!trialEndsAt) return false;
  const end = new Date(trialEndsAt).getTime();
  return Number.isFinite(end) && end <= now.getTime();
}
