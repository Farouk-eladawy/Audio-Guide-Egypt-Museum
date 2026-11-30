function ticketFrom(request) {
  const url = new URL(request.url);
  const direct = url.searchParams.get("PY/ticketId");
  if (direct) return direct;
  const match = request.url.match(/[?&]PY(?:\/|%2F)ticketId=([^&#]+)/i);
  return match ? decodeURIComponent(match[1]) : "";
}

async function currentGuide() {
  const fresh = new URL("https://tiqets.ftstravels.com/pyramids/library/index.html?src=live");
  const response = await fetch(fresh.toString());
  const headers = new Headers(response.headers);
  headers.set("cache-control", "no-store");
  headers.set("permissions-policy", "camera=(), microphone=*, geolocation=(self)");
  headers.delete("content-length");
  return new Response(response.body, { status: response.status, headers });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const ticket = ticketFrom(request);
  const door = url.pathname === "/" || url.pathname === "";
  const guidePage = url.pathname === "/pyramids/library" || url.pathname === "/pyramids/library/" || url.pathname === "/pyramids/library/index.html";
  if (ticket && door) {
    const dest = "/pyramids/library/?PY/ticketId=" + encodeURIComponent(ticket);
    const html = "<!doctype html><html><head><meta charset=\"utf-8\"><meta http-equiv=\"refresh\" content=\"0;url=" + dest + "\"><title>Egypt Audio Guide</title></head><body><script>location.replace(" + JSON.stringify(dest) + ")</script></body></html>";
    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "permissions-policy": "camera=(), microphone=*, geolocation=(self)"
      }
    });
  }
  if (ticket && guidePage) return currentGuide();
  const response = await context.next();
  const type = response.headers.get("content-type") || "";
  if (!type.includes("text/html")) return response;
  const headers = new Headers(response.headers);
  headers.set("permissions-policy", "camera=(), microphone=*, geolocation=(self)");
  headers.set("cache-control", "no-store");
  headers.delete("content-length");
  return new Response(response.body, { status: response.status, headers });
};

export const config = {
  path: ["/", "/pyramids/library", "/pyramids/library/", "/pyramids/library/index.html", "/pyramids/library/*.html"],
  cache: "manual"
};
