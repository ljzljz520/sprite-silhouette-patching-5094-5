import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  coveredCodes,
  emblemTeams,
  codeTeams,
  emblemShadow,
  codeShadow,
  settle,
  chooseRecut,
  flipPatch,
  runLanternParade,
} from "../src/scenes/lanternParade.js";

const opening = JSON.parse(await readFile(new URL("../samples/lantern-parade-opening.json", import.meta.url), "utf8"));
const reference = JSON.parse(await readFile(new URL("../reference/lantern-parade.reference.json", import.meta.url), "utf8"));
const flags = () => opening.flags.map((f) => ({ ...f }));

test("折叠拓扑：东风时 3、4 号旗在第二层，西风时 1、2 号旗在第二层", () => {
  const f = flags();
  assert.deepEqual([...coveredCodes(f, "east")], [2]); // 3 号补耳压住 2 号
  assert.deepEqual([...coveredCodes(f, "west")].sort(), [3, 4]); // 1 号压 4 号、2 号压 3 号
});

test("折层内侧的补片不遮任何暗号", () => {
  const f = flags().map((x) => ({ ...x, patched: x.id === 4 }));
  assert.deepEqual([...coveredCodes(f, "west")], []); // 4 号在西风时位于底层
  assert.deepEqual([...coveredCodes(f, "east")], [1]); // 东风时 4 号上翻压住 1 号
});

test("认队规则：补耳才可认队徽，暗号未被盖才可读", () => {
  const f = flags();
  assert.deepEqual(emblemTeams(f), [1, 2, 3]);
  assert.deepEqual(codeTeams(f, "east"), [1, 3, 4]);
  assert.equal(emblemShadow(f), "虎 鹿 鹤 ·");
  assert.equal(codeShadow(f, "east"), "甲 × 丙 丁");
});

test("开场计划两路都集合成功", () => {
  const plan = settle(flags(), "east", opening);
  assert.equal(plan.bothMet, true);
  assert.equal(plan.score, 3 * 10 + 3 * 10 + 5);
});

test("风向改变后不重剪则暗号路线错过集合", () => {
  const after = settle(flags(), "west", opening);
  assert.equal(after.stations.emblemLeader.met, true);
  assert.equal(after.stations.codeLeader.met, false);
  assert.deepEqual(after.missed, ["暗号路线"]);
  assert.equal(after.score, 3 * 10 - 25);
});

test("程序自行安排重剪：解下 1 号虎旗，剪去补片，两路恢复", () => {
  const choice = chooseRecut(flags(), "west", opening);
  assert.equal(choice.flagId, 1);
  assert.equal(choice.result.bothMet, true);
  assert.equal(choice.result.score, 2 * 10 + 3 * 10 + 5);
  assert.equal(codeShadow(choice.flags, "west"), "甲 乙 × 丁");
});

test("重剪限额：重剪后恰有一面旗的剪口改变", () => {
  const before = flags();
  const choice = chooseRecut(before, "west", opening);
  const changed = before.filter((f, i) => f.patched !== choice.flags[i].patched);
  assert.equal(changed.length, 1);
});

test("无法满足两路时，程序承担错过集合的代价", () => {
  const hard = { ...opening, quotas: { emblem: 3, code: 3 } };
  const choice = chooseRecut(flags(), "west", hard);
  assert.equal(choice.flagId, 4); // 给鱼旗补耳，保队徽路线
  assert.deepEqual(choice.result.missed, ["暗号路线"]);
  assert.equal(choice.result.score, 4 * 10 - 25);
});

test("完整流程可重现（确定性）", () => {
  const a = runLanternParade(opening);
  const b = runLanternParade(opening);
  assert.deepEqual(a, b);
  assert.equal(a.recut.flagId, 1);
  assert.equal(a.final.score, 55);
});

test("flipPatch 只翻动指定旗", () => {
  const next = flipPatch(flags(), 2);
  assert.deepEqual(next.map((f) => f.patched), [true, false, true, false]);
});

test("最终交出的结果与另行采集的参照一致", () => {
  assert.deepEqual(runLanternParade(opening), reference.result);
});
