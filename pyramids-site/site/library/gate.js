(function () {
  var current = document.currentScript;
  var appSrc = current && current.getAttribute("data-guide-app");
  var params = new URLSearchParams(window.location.search);
  var ticketId = params.get("PY/ticketId") || params.get("ticketId") || "";
  if (!ticketId) {
    try { ticketId = sessionStorage.getItem("fts-py-ticket") || ""; } catch (error) {}
  }
  if (!ticketId) {
    try {
      var savedEarly = JSON.parse(localStorage.getItem("fts-py-ok") || "null");
      if (savedEarly && savedEarly.ticketId) ticketId = savedEarly.ticketId;
    } catch (error) {}
  }
  ticketId = String(ticketId || "").trim();

  function cairoToday() {
    try { return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Cairo" }); }
    catch (error) { return ""; }
  }

  function savedPass() {
    try {
      var saved = JSON.parse(localStorage.getItem("fts-py-ok") || "null");
      return saved && saved.ticketId && saved.dateTrip && saved.dateTrip === cairoToday();
    } catch (error) {
      return false;
    }
  }

  function whenReady(run) {
    if (document.body) run();
    else document.addEventListener("DOMContentLoaded", run);
  }

  function show(message) {
    whenReady(function () {
      var panel = document.createElement("div");
      panel.className = "fts-gate";
      panel.style.cssText = "position:fixed;inset:0;display:flex;align-items:center;justify-content:center;padding:24px;background:#1a1a1a;color:#fff;font:16px/1.5 sans-serif;text-align:center;z-index:99999";
      panel.textContent = message;
      document.body.appendChild(panel);
    });
  }

  function openGuide() {
    whenReady(function () {
      document.documentElement.classList.add("fts-open");
      if (!appSrc) return;
      var script = document.createElement("script");
      script.src = appSrc;
      document.body.appendChild(script);
    });
  }

  if (!ticketId && !savedPass()) {
    show("This guide opens from your booking link, on the day of the trip.");
    return;
  }

  fetch("/.netlify/functions/verify-ticket", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ticketId: ticketId, guide: "PY" })
  }).then(function (response) {
    return response.json();
  }).then(function (data) {
    if (!data || !data.success || !data.ticket || data.ticket.guide !== "PY") {
      try { localStorage.removeItem("fts-py-ok"); } catch (error) {}
      show((data && data.message) || "This guide is closed.");
      return;
    }
    try {
      sessionStorage.setItem("fts-py-ticket", data.ticket.ticketId || ticketId);
      localStorage.setItem("fts-py-ok", JSON.stringify({
        ticketId: data.ticket.ticketId || ticketId,
        dateTrip: data.ticket.dateTrip || ""
      }));
    } catch (error) {}
    openGuide();
  }).catch(function () {
    if (savedPass()) openGuide();
    else show("This guide could not be checked. Open your booking link again.");
  });
})();
