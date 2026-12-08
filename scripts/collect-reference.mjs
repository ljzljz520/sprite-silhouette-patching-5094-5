import { readFile, writeFile, mkdir } from "node:fs/promises";
import { runLanternParade } from "../src/scenes/lanternParade.js";

const opening = JSON.parse(await readFile(new URL("../samples/lantern-parade-opening.json", import.meta.url), "utf8"));
const result = runLanternParade(opening);

const reference = {
  scene: result.scene,
  collectedBy: "scripts/collect-reference.mjs（另行采集）",
  source: "samples/lantern-parade-opening.json",
  result,
};

await mkdir(new URL("../reference/", import.meta.url), { recursive: true });
await writeFile(
  new URL("../reference/lantern-parade.reference.json", import.meta.url),
  JSON.stringify(reference, null, 2) + "\n",
);

console.log("已另行采集参照 → reference/lantern-parade.reference.json");
for (const line of result.log) console.log(line);
