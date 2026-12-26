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
const html = files.find((f) => f.fileName === "index.html").source;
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
    .replace(/<link.*?>/, () => "<style>" + style + "</style>")
    .replace(
      "</body>",
      () =>
        "<textarea hidden>" +
        read("public/NOTICE.txt", "utf8") +
        "</textarea></body>",
    ),
);
