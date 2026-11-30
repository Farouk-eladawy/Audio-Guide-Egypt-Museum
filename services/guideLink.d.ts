export type GuideCode = "GM" | "PY";

export function readGuideLink(search: string): { ticketId: string; guide: GuideCode } | null;

export function guideQuery(guide: string, ticketId: string): string;
