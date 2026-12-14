if (location.protocol === "https:" || location.hostname === "localhost") {
  navigator.serviceWorker
    ?.register("./sw.js")
    .catch(() => console.warn("Offline cache unavailable"));
}
