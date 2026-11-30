export type GuideCode = "GM" | "PY";

export function readGuideLink(search: string): { ticketId: string; guide: GuideCode } | null {
  const raw = String(search || "");
  const query = raw.indexOf("?") >= 0 ? raw.slice(raw.indexOf("?") + 1) : raw;
  const params = new URLSearchParams(query);
  let museumId = "";

  for (const [key, value] of params.entries()) {
    const name = String(key || "").trim().toLowerCase();
    const ticketId = String(value || "").trim();
    if (!ticketId) continue;
    if (name === "py/ticketid") return { ticketId, guide: "PY" };
    if (name === "gm/ticketid" || name === "ticketid") museumId = ticketId;
  }

  if (!museumId) return null;
  return { ticketId: museumId, guide: "GM" };
}

export function guideQuery(guide: string, ticketId: string): string {
  const code = guide === "PY" ? "PY" : "GM";
  return "?" + code + "/ticketId=" + encodeURIComponent(String(ticketId || "").trim());
}
