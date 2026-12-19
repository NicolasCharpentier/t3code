// Fork: abonnements affichés à côté de chaque fournisseur dans le dialogue d'usage. À éditer à la main.
// renewsOn : une date de renouvellement connue (AAAA-MM-JJ), les suivantes avancent de mois en mois.
// endsOn : à remplir si l'abonnement est résilié (affiche la date de fin à la place).

export interface ForkSubscription {
  readonly driver: string;
  readonly plan: string;
  readonly renewsOn: string;
  readonly price: string;
  readonly endsOn?: string;
}

export const FORK_SUBSCRIPTIONS: readonly ForkSubscription[] = [
  // Reçu Anthropic du 24/11/2026 : 90 € + 20 % TVA.
  { driver: "claudeAgent", plan: "Claude Max", renewsOn: "2026-12-24", price: "108 €" },
  // Souscrit le 19/12/2026, premier mois offert.
  { driver: "codex", plan: "ChatGPT Plus", renewsOn: "2027-01-19", price: "19,17 €" },
  // Google Play, commande du 28/11/2026 (résiliation annulée).
  { driver: "antigravity", plan: "Google AI Pro", renewsOn: "2026-12-28", price: "21,99 €" },
];

function parseDay(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y!, m! - 1, d!);
}

function addMonths(date: Date, months: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return target;
}

export function nextRenewal(sub: ForkSubscription, now: number): Date {
  const anchor = parseDay(sub.renewsOn);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  let next = anchor;
  for (let i = 1; next < today && i < 600; i++) next = addMonths(anchor, i);
  return next;
}

export function forkSubscriptionFor(driver: string): ForkSubscription | undefined {
  return FORK_SUBSCRIPTIONS.find((sub) => sub.driver === driver);
}

const dayFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });

export function forkSubscriptionSummary(driver: string, now: number): string | null {
  const sub = forkSubscriptionFor(driver);
  if (!sub) return null;
  if (sub.endsOn) return `${sub.plan} · se termine le ${dayFormat.format(parseDay(sub.endsOn))}`;
  return `${sub.plan} · ${sub.price} le ${dayFormat.format(nextRenewal(sub, now))}`;
}
