import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { runLanternParade } from "../src/scenes/lanternParade.js";

const opening = JSON.parse(await readFile(new URL("../samples/lantern-parade-opening.json", import.meta.url), "utf8"));
const reference = JSON.parse(await readFile(new URL("../reference/lantern-parade.reference.json", import.meta.url), "utf8"));

const result = runLanternParade(opening);
for (const line of result.log) console.log(line);

try {
  assert.deepStrictEqual(result, reference.result);
  console.log("\n检验通过：本次最终交出的结果与另行采集的参照一致。");
} catch {
  console.error("\n检验不通过：最终结果与另行采集的参照不一致。");
  console.error(`总分：实际 ${result.final.score} ／ 参照 ${reference.result.final.score}`);
  console.error(`重剪：实际 ${JSON.stringify(result.recut)} ／ 参照 ${JSON.stringify(reference.result.recut)}`);
  console.error(`影纹（队徽站）：实际 ${result.final.stations.emblemLeader.shadow} ／ 参照 ${reference.result.final.stations.emblemLeader.shadow}`);
  console.error(`影纹（暗号站）：实际 ${result.final.stations.codeLeader.shadow} ／ 参照 ${reference.result.final.stations.codeLeader.shadow}`);
  process.exitCode = 1;
}
