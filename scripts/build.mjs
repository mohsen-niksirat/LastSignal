import { build } from "esbuild";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";

const root = fileURLToPath(new URL("../", import.meta.url));
const file = (path) => resolve(root, path);
const fixtures = process.argv.includes("--fixtures");
const entry = fixtures
  ? {
      stdin: {
        contents:
          (await readFile(file("src/app.mjs"), "utf8")) +
          "\n" +
          (await readFile(file("tests/browser-fixture.mjs"), "utf8")),
        resolveDir: file("src"),
        sourcefile: "app-with-browser-fixtures.mjs",
      },
    }
  : { entryPoints: [file("src/app.mjs")] };
const outputName = fixtures ? "Last-Signal.test.html" : "Last-Signal.html";
const [html, css, license, bundle] = await Promise.all([
  readFile(file("src/index.html"), "utf8"),
  readFile(file("src/game.css"), "utf8"),
  readFile(file("THIRD-PARTY-LICENSES.txt"), "utf8"),
  build({
    ...entry,
    minify: !fixtures,
    absWorkingDir: root,
    bundle: true,
    format: "iife",
    target: "es2022",
    charset: "utf8",
    legalComments: "none",
    write: false,
  }),
]);
const js = bundle.outputFiles[0].text;
if (/<\/script/i.test(js) || /<\/style/i.test(css) || license.includes("-->")) {
  throw new Error("Unsafe HTML delimiter in a bundled asset");
}
for (const marker of ["<!-- GAME_SCRIPT -->", "<!-- GAME_STYLES -->"]) {
  if (html.split(marker).length !== 2)
    throw new Error(`Expected one ${marker}`);
}
new Script(js, { filename: "Last-Signal.html (inline script)" });
await mkdir(file("dist"), { recursive: true });
const output = html
  .replace("<!-- GAME_STYLES -->", () => `<style>\n${css}</style>`)
  .replace(
    "<!-- GAME_SCRIPT -->",
    () => `<!--\n${license}-->\n<script>\n${js}</script>`,
  );
await writeFile(file("dist/" + outputName), output);
console.log(`dist/${outputName} (${Buffer.byteLength(output)} bytes)`);
