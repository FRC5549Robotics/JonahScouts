if ((location.protocol === "https:" || location.hostname === "localhost") && navigator.serviceWorker) {
  const sw = navigator.serviceWorker;
  sw.register("./sw.js", {updateViaCache:"none"}).then(reg => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
    sw.addEventListener("controllerchange", () => {
      if (document.getElementById("updateNotice")) return;
      const notice = document.createElement("button");
      notice.id = "updateNotice";
      notice.textContent = "Update ready - Save your work, then tap to reload";
      notice.onclick = () => { if (confirm("Reload now? Unsaved edits will be lost. Reconnect after reload.")) location.reload(); };
      document.querySelector(".liveStrip").append(notice);
    });
  }).catch(() => console.warn("Offline cache unavailable"));
}
