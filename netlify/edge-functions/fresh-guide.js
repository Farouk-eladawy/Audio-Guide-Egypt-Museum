function allowLocation(response) {
  const headers = new Headers(response.headers);
  headers.set("permissions-policy", "camera=(), microphone=*, geolocation=(self)");
  headers.set("cache-control", "no-store");
  headers.delete("content-length");
  return new Response(response.body, { status: response.status, headers });
}

export default async (request, context) => {
  const url = new URL(request.url);
  const ticket = url.searchParams.get("PY/ticketId");
  const door = url.pathname === "/" || url.pathname === "";
  const guide = url.pathname === "/pyramids/library" || url.pathname === "/pyramids/library/";
  if (ticket && door) {
    const dest = "/pyramids/library/?PY/ticketId=" + encodeURIComponent(ticket) + "&r=11";
    const html = "<!doctype html><html><head><meta charset=\"utf-8\"><meta http-equiv=\"refresh\" content=\"0;url=" + dest + "\"><title>Egypt Audio Guide</title><meta property=\"og:title\" content=\"Egypt Audio Guide\"><meta property=\"og:description\" content=\"Egypt Audio Guide\"><meta property=\"og:image\" content=\"https://tiqets.ftstravels.com/icon-512.png\"></head><body><script>location.replace(" + JSON.stringify(dest) + ")</script></body></html>";
    return new Response(html, {
      status: 200,
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "permissions-policy": "camera=(), microphone=*, geolocation=(self)"
      }
    });
  }
  if (ticket && !url.searchParams.get("r") && guide) {
    const fresh = new URL("/pyramids/library/index.html", url.origin);
    fresh.searchParams.set("v", "11");
    return allowLocation(await fetch(fresh.toString()));
  }
  const response = await context.next();
  const type = response.headers.get("content-type") || "";
  if (type.includes("text/html")) return allowLocation(response);
  return response;
};

export const config = {
  path: ["/", "/pyramids/library", "/pyramids/library/", "/pyramids/library/*.html"],
  cache: "manual"
};
