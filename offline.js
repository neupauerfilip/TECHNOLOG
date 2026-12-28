(() => {
  const button = document.getElementById("installApp");
  const status = document.getElementById("offlineState");
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    button.hidden = false;
    button.onclick = async () => {
      button.hidden = true;
      await event.prompt();
    };
  });
  window.addEventListener("appinstalled", () => { button.hidden = true; });
  if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) {
    status.textContent = "Tento prohlížeč nebo adresa nepodporuje offline režim.";
    return;
  }
  let registration, failed = false;
  function refresh() {
    const active = registration?.active;
    const prefix = navigator.onLine ? "" : "Bez připojení · ";
    let message = "Připravuji aplikaci pro práci offline…";
    if (failed) message = active
      ? "Aktualizace se nezdařila. Zůstává předchozí verze."
      : "Offline kopie není připravená. Zkontroluj připojení a volné místo.";
    else if (active && registration.waiting)
      message = "Nová verze je připravená. Ulož práci a zavři všechna okna TECHNOLOGU.";
    else if (active) message = "Připraveno pro práci offline";
    status.textContent = prefix + message;
  }
  function watch() {
    const worker = registration.installing;
    if (!worker) return;
    failed = false;
    worker.addEventListener("statechange", () => {
      failed = worker.state === "redundant";
      refresh();
    });
  }
  window.addEventListener("offline",refresh);
  window.addEventListener("online",refresh);
  refresh();
  navigator.serviceWorker.register("./sw.js",{updateViaCache:"none"}).then(reg => {
    registration = reg;
    reg.addEventListener("updatefound",watch);
    watch();
    refresh();
  }).catch(() => {failed = true;refresh()});
})();
