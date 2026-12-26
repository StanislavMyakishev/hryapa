import { readFileSync as read, writeFileSync as write } from "node:fs";
import { build } from "vite";
// Create a second, self-contained file for local play without an HTTP server.
const bundle = await build({
  configFile: false,
  base: "./",
  build: {
    write: false,
    modulePreload: false,
    assetsInlineLimit: 5000000,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const files = bundle.output;
// Only the hosted build has an install URL. Keep the offline icons local.
const html = files
  .find((f) => f.fileName === "index.html")
  .source.replace(/<link rel="manifest"[^>]*>/, "")
  .replace(/href="\.\/(snout\.svg|snout-180\.png)"/g, (_, file) => {
    const mime = file.endsWith(".svg") ? "image/svg+xml" : "image/png";
    return `href="data:${mime};base64,${read("public/" + file).toString("base64")}"`;
  });
const style = files.find((f) => f.fileName.endsWith(".css")).source;
const js = files
  .find((f) => f.type === "chunk")
  .code.replaceAll("</script", "<\\/script");
write(
  "Triple Trouble.html",
  html
    .replace(
      /<script.*?<\/script>/,
      () => '<script type="module">' + js + "</script>",
    )
    .replace(
      /<link rel="stylesheet"[^>]*>/,
      () => "<style>" + style + "</style>",
    )
    .replace(
      "</body>",
      () =>
        "<textarea hidden>" +
        read("public/NOTICE.txt", "utf8") +
        "</textarea></body>",
    ),
);
