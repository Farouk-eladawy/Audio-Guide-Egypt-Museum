export default async (request, context) => {
  const url = new URL(request.url);
  const ticket = url.searchParams.get("PY/ticketId");
  const door = url.pathname === "/" || url.pathname === "";
  const guide = url.pathname === "/pyramids/library" || url.pathname === "/pyramids/library/";
  if (ticket && !url.searchParams.get("r") && (door || guide)) {
    const dest = new URL("/pyramids/library/", url.origin);
    dest.searchParams.set("PY/ticketId", ticket);
    dest.searchParams.set("r", "9");
    return Response.redirect(dest.toString(), 302);
  }
  return context.next();
};

export const config = {
  path: ["/", "/pyramids/library", "/pyramids/library/"],
  cache: "manual"
};
