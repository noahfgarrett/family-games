export const release =
  new URL(import.meta.url).searchParams.get("v") || "legacy";
const service = navigator.serviceWorker;
const updateButton =
  document.getElementById("install-update") || document.createElement("button");
let registration;
let checking;
export function checkUpdate() {
  if (checking) return checking;
  checking = (async () => {
    try {
      const response = await fetch("./version.json?check=" + Date.now(), {
        cache: "no-store",
      });
      if (!response.ok) throw Error();
      const latest = await response.json();
      if (!latest.release) throw Error();
      if (latest.release === release) return "Current version installed.";
      updateButton.hidden = false;
      registration?.update().catch(() => {});
      return "A new version is available.";
    } catch {
      return "Couldn’t check for updates. Check your connection and try again.";
    }
  })().finally(() => {
    checking = null;
  });
  return checking;
}
export function setupUpdates(playing, canReload) {
  if (!updateButton.isConnected) {
    updateButton.id = "install-update";
    updateButton.hidden = true;
    updateButton.textContent = "Reload to update";
    document.body.append(updateButton);
  }
  updateButton.onclick = () => {
    if (!playing() && canReload()) {
      const url = new URL(location.href);
      url.searchParams.set("update", Date.now());
      location.replace(url);
    }
  };
  if (service) {
    service
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        registration = reg;
      })
      .catch(() => {});
    service.addEventListener("controllerchange", checkUpdate);
  }
  // A Home Screen app can resume an existing document without navigating.
  const resume = () => {
    if (!document.hidden) checkUpdate();
  };
  document.addEventListener("visibilitychange", resume);
  window.addEventListener("online", resume);
  checkUpdate();
}
