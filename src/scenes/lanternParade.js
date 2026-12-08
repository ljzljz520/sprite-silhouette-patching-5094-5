export const SCENE_NAME = "灯笼游行的影纹拼旗";

// 四面旗共用一张透光纸，沿中线对折：1↔4、2↔3 互为折对。
export const FOLD_PAIRS = [[1, 4], [2, 3]];
// 风向决定哪一半压在上面（折叠后的第二层）。
export const TOP_LAYER = { east: [3, 4], west: [1, 2] };
export const WIND_NAMES = { east: "东风", west: "西风" };

function byId(flags) {
  return new Map(flags.map((f) => [f.id, f]));
}

function namesOf(flags, ids) {
  const map = byId(flags);
  return ids.map((id) => map.get(id).name);
}

// 第二层上补了兽耳的旗，其补片会盖住折对那面旗的集合暗号。
export function coveredCodes(flags, wind) {
  const map = byId(flags);
  const top = new Set(TOP_LAYER[wind]);
  const covered = new Set();
  for (const [a, b] of FOLD_PAIRS) {
    const topId = top.has(a) ? a : b;
    const bottomId = topId === a ? b : a;
    if (map.get(topId)?.patched) covered.add(bottomId);
  }
  return covered;
}

export function emblemTeams(flags) {
  return flags.filter((f) => f.patched).map((f) => f.id);
}

export function codeTeams(flags, wind) {
  const covered = coveredCodes(flags, wind);
  return flags.filter((f) => !covered.has(f.id)).map((f) => f.id);
}

export function emblemShadow(flags) {
  return flags.map((f) => (f.patched ? f.animal : "·")).join(" ");
}

export function codeShadow(flags, wind) {
  const covered = coveredCodes(flags, wind);
  return flags.map((f) => (covered.has(f.id) ? "×" : f.code)).join(" ");
}

function settleRoute(qualifiers, quota, scoring) {
  const met = qualifiers.length >= quota;
  return {
    qualifiers,
    quota,
    met,
    score: met ? qualifiers.length * scoring.perRecognition : -scoring.missPenalty,
  };
}

// 从两位领队站点举旗，照实投下影纹，结算两路集合。
export function settle(flags, wind, config) {
  const emblemIds = emblemTeams(flags);
  const codeIds = codeTeams(flags, wind);
  const emblemRoute = settleRoute(emblemIds, config.quotas.emblem, config.scoring);
  const codeRoute = settleRoute(codeIds, config.quotas.code, config.scoring);
  const bothMet = emblemRoute.met && codeRoute.met;
  const missed = [];
  if (!emblemRoute.met) missed.push("队徽路线");
  if (!codeRoute.met) missed.push("暗号路线");
  return {
    wind,
    windName: WIND_NAMES[wind],
    stations: {
      emblemLeader: { ...emblemRoute, shadow: emblemShadow(flags) },
      codeLeader: { ...codeRoute, shadow: codeShadow(flags, wind) },
    },
    gates: {
      [config.gates.emblem]: { reached: emblemRoute.met, teams: namesOf(flags, emblemIds) },
      [config.gates.code]: { reached: codeRoute.met, teams: namesOf(flags, codeIds) },
    },
    bothMet,
    missed,
    score: emblemRoute.score + codeRoute.score + (bothMet ? config.scoring.bothMetBonus : 0),
  };
}

export function flipPatch(flags, flagId) {
  return flags.map((f) => (f.id === flagId ? { ...f, patched: !f.patched } : f));
}

function rankTuple(candidate) {
  return [
    candidate.result.score,
    candidate.result.bothMet ? 1 : 0,
    candidate.flagId === null ? 1 : 0,
    candidate.flagId === null ? 0 : -candidate.flagId,
  ];
}

function isGreater(a, b) {
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}

// 风向改变后只够解下一面旗：程序枚举「不动 + 重剪任意一面」，自取结算最优者。
export function chooseRecut(flags, wind, config) {
  const candidates = [null, ...flags.map((f) => f.id)].map((flagId) => {
    const next = flagId === null ? flags : flipPatch(flags, flagId);
    return { flagId, flags: next, result: settle(next, wind, config) };
  });
  let best = candidates[0];
  for (const candidate of candidates.slice(1)) {
    if (isGreater(rankTuple(candidate), rankTuple(best))) best = candidate;
  }
  return best;
}

// 完整流程：开场举旗 → 风向改变 → 程序自行安排重剪 → 两站最终结算。
export function runLanternParade(opening) {
  const flags = opening.flags.map((f) => ({ ...f }));
  const plan = settle(flags, opening.wind, opening);
  const to = opening.wind === "east" ? "west" : "east";
  const choice = chooseRecut(flags, to, opening);
  const final = settle(choice.flags, to, opening);
  const target = choice.flagId === null ? null : flags.find((f) => f.id === choice.flagId);
  const recut = target === null
    ? null
    : {
        flagId: target.id,
        name: target.name,
        patchedBefore: target.patched,
        patchedAfter: !target.patched,
        action: target.patched ? "剪去兽耳补片" : "补足半边兽耳",
      };
  const log = [
    `开场${WIND_NAMES[opening.wind]}：队徽路线认出 ${plan.stations.emblemLeader.qualifiers.length} 面，暗号路线认出 ${plan.stations.codeLeader.qualifiers.length} 面`,
    `风向改变：${WIND_NAMES[opening.wind]} → ${WIND_NAMES[to]}，只够解下一面旗重新剪口`,
    recut ? `程序解下 ${recut.flagId} 号「${recut.name}」重新剪口：${recut.action}` : "程序判定无需重剪",
    `队徽领队站影纹：${final.stations.emblemLeader.shadow}`,
    `暗号领队站影纹：${final.stations.codeLeader.shadow}`,
    ...Object.entries(final.gates).map(([gate, g]) =>
      g.reached ? `「${gate}」集合成功：${g.teams.join("、")}` : `「${gate}」错过集合，承担代价 -${opening.scoring.missPenalty}`),
    `结算总分：${final.score}`,
  ];
  return { scene: SCENE_NAME, plan, windChange: { from: opening.wind, to }, recut, final, log };
}
