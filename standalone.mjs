// Build a single offline copy outside the Pages directory. No dependencies.
import { readFileSync, writeFileSync } from "node:fs";
const read = (name, enc = "utf8") =>
  readFileSync(new URL(name, import.meta.url), enc);
const html = read("index.html")
  .replace(
    "<dialog",
    () =>
      '<script id="practiceData" type="application/json">' +
      read("events/2026new.json").replaceAll("<", "\\u003c") +
      '</script><script id="chesapeake" type="application/json">' +
      read("events/2026chcmp.json").replaceAll("<", "\\u003c") +
      "</script><dialog>",
  )
  .replace(/<link[^>]*manifest[^>]*>/g, "")
  .replace(
    /<link[^>]*style\.css[^>]*>/,
    () => "<style>" + read("style.css") + "</style>",
  )
  .replace(
    'src="logo.png"',
    'src="data:image/png;base64,' + read("logo.png", "base64") + '"',
  )
  .replace(/<script src="([^"?]+)(?:[?][^"]*)?"><\/script>/g, (_, file) =>
    file === "install.js"
      ? ""
      : "<script>\n" +
        read(file).replace(/<\/script/gi, "<\\/script") +
        "\n</script>",
  )
  .replace(
    "</html>",
    () =>
      '<script type="text/plain" id="credits">jsQR · Copyright Cosmo Wolfe and contributors\n' +
      read("vendor/jsQR-LICENSE.txt") +
      "</script></html>",
  );
writeFileSync(new URL("../Gryphon-v9.6.html", import.meta.url), html);
