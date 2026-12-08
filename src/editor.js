import {
  WIND_NAMES,
  TOP_LAYER,
  FOLD_PAIRS,
  coveredCodes,
  emblemShadow,
  codeShadow,
  settle,
  chooseRecut,
  runLanternParade,
} from "./scenes/lanternParade.js";
import { buildSilhouette } from "./outlines.js";

const SAMPLE_URL = "samples/lantern-parade-opening.json";
const REFERENCE_URL = "reference/lantern-parade.reference.json";

const SHEET = { x: 40, y: 70, w: 880, h: 330 };
const CELL_W = SHEET.w / 4;

function cellRect(i) {
  return { x: SHEET.x + i * CELL_W, y: SHEET.y, w: CELL_W, h: SHEET.h };
}

function mapPoints(pts, cell, angle) {
  const cx = cell.x + cell.w / 2;
  const cy = cell.y;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return pts.map(([nx, ny]) => {
    const x = cell.x + nx * cell.w;
    const y = cell.y + ny * cell.h;
    const dx = x - cx;
    const dy = y - cy;
    return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
  });
}

function drawPoly(ctx, pts, { fill = null, stroke = null, dash = [] } = {}) {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.setLineDash(dash);
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.setLineDash([]);
}

function drawSilhouette(ctx, flag, cell, angle, { ink, earInk, showFullEar }) {
  const silhouette = buildSilhouette(flag.animal);
  for (const poly of silhouette.fills) {
    drawPoly(ctx, mapPoints(poly, cell, angle), { fill: ink });
  }
  if (showFullEar) {
    drawPoly(ctx, mapPoints(silhouette.earFull, cell, angle), { fill: earInk });
  } else {
    drawPoly(ctx, mapPoints(silhouette.earHalf, cell, angle), { stroke: earInk, dash: [5, 4] });
  }
}

async function main() {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");
  const els = {
    windBadge: document.getElementById("windBadge"),
    patchInfo: document.getElementById("patchInfo"),
    patchHints: document.getElementById("patchHints"),
    chkHints: document.getElementById("chkHints"),
    chkFold: document.getElementById("chkFold"),
    resultBody: document.getElementById("resultBody"),
    log: document.getElementById("log"),
    btnPlay: document.getElementById("btnPlay"),
  };

  const state = {
    opening: null,
    original: null,
    reference: null,
    flags: [],
    wind: "east",
    selectedId: 1,
    view: "sheet",
    playing: true,
    t: 0,
  };

  function log(message) {
    const li = document.createElement("li");
    li.textContent = message;
    els.log.prepend(li);
    while (els.log.children.length > 60) els.log.lastChild.remove();
  }

  function flagById(id) {
    return state.flags.find((f) => f.id === id);
  }

  function swayAngle(i, t) {
    const onTop = TOP_LAYER[state.wind].includes(state.flags[i]?.id);
    return 0.035 * Math.sin(t * 1.6 + i * 0.9) * (onTop ? 1.5 : 0.8);
  }

  function drawSheet() {
    ctx.fillStyle = "#241a12";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "rgba(247, 234, 208, 0.94)";
    ctx.beginPath();
    ctx.roundRect(SHEET.x, SHEET.y, SHEET.w, SHEET.h, 10);
    ctx.fill();
    ctx.strokeStyle = "#8a6a44";
    ctx.stroke();

    const covered = coveredCodes(state.flags, state.wind);
    state.flags.forEach((flag, i) => {
      const cell = cellRect(i);
      ctx.strokeStyle = "#b89a6d";
      ctx.setLineDash([6, 5]);
      ctx.strokeRect(cell.x, cell.y, cell.w, cell.h);
      ctx.setLineDash([]);
      if (els.chkFold.checked) {
        if (TOP_LAYER[state.wind].includes(flag.id)) {
          ctx.fillStyle = "rgba(166, 58, 42, 0.10)";
          ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
        }
      }
      drawSilhouette(ctx, flag, cell, swayAngle(i, state.t), {
        ink: "#5a3a22",
        earInk: flag.patched ? "#a63a2a" : "#8a6a44",
        showFullEar: flag.patched,
      });
      ctx.fillStyle = "#4a2f1d";
      ctx.font = "15px serif";
      ctx.fillText(`${flag.id} 号「${flag.name}」 暗号 ${flag.code}`, cell.x + 12, cell.y + 24);
      if (covered.has(flag.id)) {
        ctx.fillStyle = "#a63a2a";
        ctx.fillText("暗号被盖", cell.x + 12, cell.y + 44);
      }
      if (flag.id === state.selectedId) {
        ctx.strokeStyle = "#a63a2a";
        ctx.lineWidth = 3;
        ctx.strokeRect(cell.x + 2, cell.y + 2, cell.w - 4, cell.h - 4);
        ctx.lineWidth = 1;
      }
    });

    if (els.chkFold.checked) drawFoldOverlay();
    drawCaptions("拼旗全景 · 四面旗共用一张透光纸");
  }

  function drawFoldOverlay() {
    const midX = SHEET.x + SHEET.w / 2;
    ctx.strokeStyle = "#4a6a8a";
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    ctx.moveTo(midX, SHEET.y - 14);
    ctx.lineTo(midX, SHEET.y + SHEET.h + 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#4a6a8a";
    ctx.font = "13px serif";
    ctx.fillText(`折线 · ${WIND_NAMES[state.wind]}：${TOP_LAYER[state.wind].join("、")} 号在第二层`, midX - 110, SHEET.y - 20);

    const map = new Map(state.flags.map((f) => [f.id, f]));
    for (const [a, b] of FOLD_PAIRS) {
      const topId = TOP_LAYER[state.wind].includes(a) ? a : b;
      const bottomId = topId === a ? b : a;
      if (!map.get(topId).patched) continue;
      const from = cellRect(topId - 1);
      const to = cellRect(bottomId - 1);
      ctx.strokeStyle = "#a63a2a";
      ctx.beginPath();
      ctx.moveTo(from.x + from.w / 2, SHEET.y + SHEET.h + 24);
      ctx.quadraticCurveTo((from.x + to.x) / 2 + from.w / 4, SHEET.y + SHEET.h + 52, to.x + to.w / 2, SHEET.y + SHEET.h + 24);
      ctx.stroke();
      ctx.fillStyle = "#a63a2a";
      ctx.fillText(`${topId} 号补片盖住 ${bottomId} 号暗号`, Math.min(from.x, to.x) + 30, SHEET.y + SHEET.h + 46);
    }
  }

  function drawEmblemStation() {
    const glow = ctx.createRadialGradient(480, 260, 80, 480, 260, 620);
    glow.addColorStop(0, "#f5c86b");
    glow.addColorStop(1, "#1c1208");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    state.flags.forEach((flag, i) => {
      const cell = cellRect(i);
      drawSilhouette(ctx, flag, cell, swayAngle(i, state.t), {
        ink: "rgba(46, 28, 16, 0.92)",
        earInk: flag.patched ? "#2e1c10" : "#5a3a22",
        showFullEar: flag.patched,
      });
      ctx.fillStyle = flag.patched ? "#2e1c10" : "#8a6a44";
      ctx.font = "bold 30px serif";
      ctx.textAlign = "center";
      ctx.fillText(flag.patched ? flag.animal : "·", cell.x + cell.w / 2, cell.y + cell.h - 18);
      ctx.textAlign = "left";
    });
    drawCaptions(`逆光 · 队徽领队站 · 影纹：${emblemShadow(state.flags)}`);
  }

  function drawCodeStation() {
    ctx.fillStyle = "#e8e2d0";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const covered = coveredCodes(state.flags, state.wind);
    state.flags.forEach((flag, i) => {
      const cell = cellRect(i);
      drawSilhouette(ctx, flag, cell, swayAngle(i, state.t), {
        ink: "rgba(90, 58, 34, 0.15)",
        earInk: "rgba(90, 58, 34, 0.3)",
        showFullEar: flag.patched,
      });
      const hidden = covered.has(flag.id);
      ctx.fillStyle = hidden ? "#9a8f7a" : "#3a2a1c";
      ctx.font = "bold 72px serif";
      ctx.textAlign = "center";
      ctx.fillText(flag.code, cell.x + cell.w / 2, cell.y + cell.h / 2 + 24);
      if (hidden) {
        ctx.strokeStyle = "#a63a2a";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(cell.x + cell.w / 2 - 40, cell.y + cell.h / 2 - 40);
        ctx.lineTo(cell.x + cell.w / 2 + 40, cell.y + cell.h / 2 + 40);
        ctx.moveTo(cell.x + cell.w / 2 + 40, cell.y + cell.h / 2 - 40);
        ctx.lineTo(cell.x + cell.w / 2 - 40, cell.y + cell.h / 2 + 40);
        ctx.stroke();
        ctx.lineWidth = 1;
      }
      ctx.textAlign = "left";
    });
    drawCaptions(`透光 · 暗号领队站 · 影纹：${codeShadow(state.flags, state.wind)}`);
  }

  function drawCaptions(text) {
    ctx.fillStyle = "#f2dfb8";
    ctx.font = "16px serif";
    ctx.fillText(text, SHEET.x, 40);
    ctx.fillText(`当前风向：${WIND_NAMES[state.wind]}`, SHEET.x + SHEET.w - 150, 40);
  }

  function draw() {
    if (state.view === "emblem") drawEmblemStation();
    else if (state.view === "code") drawCodeStation();
    else drawSheet();
  }

  let last = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000 || 0);
    last = now;
    if (state.playing) state.t += dt;
    draw();
    requestAnimationFrame(frame);
  }

  function renderPatchPanel() {
    const flag = flagById(state.selectedId);
    if (!flag) return;
    const onTop = TOP_LAYER[state.wind].includes(flag.id);
    els.patchInfo.textContent =
      `${flag.id} 号「${flag.name}」· ${flag.animal} · 暗号「${flag.code}」· ` +
      `${flag.patched ? "已补半边兽耳" : "兽耳未补"} · ${onTop ? "折叠后在第二层" : "折叠后在折层内侧"}`;
    els.patchHints.style.display = els.chkHints.checked ? "" : "none";
    if (!els.chkHints.checked) return;
    const pair = FOLD_PAIRS.find((p) => p.includes(flag.id));
    const partnerId = pair[0] === flag.id ? pair[1] : pair[0];
    const partner = flagById(partnerId);
    const covered = coveredCodes(state.flags, state.wind);
    const lines = [];
    if (flag.patched) {
      lines.push(`逆光下可认出队徽「${flag.animal}」。`);
      lines.push(onTop ? `本旗在第二层，补片会盖住 ${partnerId} 号旗的暗号「${partner.code}」。` : "本旗在折层内侧，补片不遮别旗暗号。");
    } else {
      lines.push("兽耳未补，逆光下队徽残缺，队徽领队认不出本旗。");
      lines.push(covered.has(flag.id) ? `暗号「${flag.code}」正被 ${partnerId} 号旗的补片盖住。` : `暗号「${flag.code}」可被暗号领队读出。`);
    }
    lines.push(`名额：队徽路线需 ${state.opening.quotas.emblem} 面，暗号路线需 ${state.opening.quotas.code} 面。`);
    els.patchHints.innerHTML = lines.map((l) => `<div>${l}</div>`).join("");
  }

  function renderResult(r) {
    const row = (name, s) =>
      `<tr><td>${name}</td><td>${s.shadow}</td><td>${s.qualifiers.length} / ${s.quota}</td>` +
      `<td class="${s.met ? "ok" : "bad"}">${s.met ? "集合成功" : "错过集合"}</td></tr>`;
    const gates = Object.entries(r.gates)
      .map(([gate, g]) => `<div>「${gate}」${g.reached ? `集合成功：${g.teams.join("、")}` : "错过集合"}</div>`)
      .join("");
    els.resultBody.innerHTML =
      `<table><tr><th>领队站</th><th>影纹</th><th>认出/名额</th><th>结果</th></tr>` +
      row("队徽领队站", r.stations.emblemLeader) +
      row("暗号领队站", r.stations.codeLeader) +
      `</table>${gates}<div class="score">结算总分：${r.score}</div>`;
  }

  function syncWindBadge() {
    els.windBadge.textContent = `风向：${WIND_NAMES[state.wind]}`;
  }

  function applyOpening(opening, sourceLabel) {
    state.opening = opening;
    state.flags = opening.flags.map((f) => ({ ...f }));
    state.wind = opening.wind;
    state.selectedId = opening.flags[0].id;
    syncWindBadge();
    renderPatchPanel();
    log(`已载入开场样本（${sourceLabel}）：${opening.flags.map((f) => f.name).join("、")}`);
  }

  async function doVerify() {
    if (!state.reference) {
      state.reference = await (await fetch(REFERENCE_URL)).json();
    }
    const submitted = { ...state.opening, wind: state.wind, flags: state.flags.map((f) => ({ ...f })) };
    const result = runLanternParade(submitted);
    const expected = state.reference.result;
    const pass = JSON.stringify(result) === JSON.stringify(expected);
    renderResult(result.final);
    const lines = [
      `检验：以当前状态为开场跑完整流程，对照另行采集的参照。`,
      `总分：交出 ${result.final.score} ／ 参照 ${expected.final.score}`,
      `重剪：交出 ${result.recut ? `${result.recut.flagId} 号（${result.recut.action}）` : "无"} ／ 参照 ${expected.recut ? `${expected.recut.flagId} 号（${expected.recut.action}）` : "无"}`,
      pass ? "检验通过：与参照一致。" : "检验不通过：与参照不一致。",
    ];
    for (const line of lines) log(line);
    els.resultBody.insertAdjacentHTML(
      "beforeend",
      `<div class="${pass ? "ok" : "bad"}">${pass ? "检验通过：与另行采集的参照一致" : "检验不通过：与参照不一致"}</div>`,
    );
  }

  canvas.addEventListener("click", (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * canvas.height;
    if (y < SHEET.y || y > SHEET.y + SHEET.h) return;
    const i = Math.floor((x - SHEET.x) / CELL_W);
    if (i >= 0 && i < state.flags.length) {
      state.selectedId = state.flags[i].id;
      renderPatchPanel();
    }
  });

  document.getElementById("btnPatch").addEventListener("click", () => {
    flagById(state.selectedId).patched = true;
    log(`手工剪口：${state.selectedId} 号旗补足半边兽耳`);
    renderPatchPanel();
  });
  document.getElementById("btnUnpatch").addEventListener("click", () => {
    flagById(state.selectedId).patched = false;
    log(`手工剪口：${state.selectedId} 号旗剪去兽耳补片`);
    renderPatchPanel();
  });
  els.chkHints.addEventListener("change", renderPatchPanel);
  els.chkFold.addEventListener("change", () => {});

  document.getElementById("btnWind").addEventListener("click", () => {
    const from = state.wind;
    const to = from === "east" ? "west" : "east";
    const choice = chooseRecut(state.flags, to, state.opening);
    state.wind = to;
    if (choice.flagId !== null) state.flags = choice.flags;
    syncWindBadge();
    log(`风向改变：${WIND_NAMES[from]} → ${WIND_NAMES[to]}，只够解下一面旗重新剪口`);
    log(choice.flagId === null ? "程序判定无需重剪" : `程序解下 ${choice.flagId} 号「${flagById(choice.flagId).name}」重新剪口`);
    const r = settle(state.flags, state.wind, state.opening);
    renderResult(r);
    renderPatchPanel();
    for (const [gate, g] of Object.entries(r.gates)) {
      log(`「${gate}」${g.reached ? `集合成功：${g.teams.join("、")}` : `错过集合，承担代价 -${state.opening.scoring.missPenalty}`}`);
    }
    log(`结算总分：${r.score}`);
  });

  document.getElementById("btnSettle").addEventListener("click", () => {
    const r = settle(state.flags, state.wind, state.opening);
    renderResult(r);
    log(`举旗结算：队徽站影纹 ${r.stations.emblemLeader.shadow} ；暗号站影纹 ${r.stations.codeLeader.shadow} ；总分 ${r.score}`);
  });

  document.getElementById("btnVerify").addEventListener("click", () => {
    doVerify().catch((err) => log(`检验失败：${err.message}`));
  });

  document.getElementById("btnReset").addEventListener("click", () => {
    applyOpening(JSON.parse(JSON.stringify(state.original)), "重置开场");
  });

  document.getElementById("btnSave").addEventListener("click", () => {
    const sample = { ...state.opening, wind: state.wind, flags: state.flags };
    const blob = new Blob([JSON.stringify(sample, null, 2) + "\n"], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lantern-parade-opening.json";
    a.click();
    URL.revokeObjectURL(a.href);
    log("已把当前开场存为可编辑样本（下载 JSON）。");
  });

  const fileLoad = document.getElementById("fileLoad");
  document.getElementById("btnLoad").addEventListener("click", () => fileLoad.click());
  fileLoad.addEventListener("change", async () => {
    const file = fileLoad.files[0];
    if (!file) return;
    try {
      const sample = JSON.parse(await file.text());
      if (!Array.isArray(sample.flags) || sample.flags.length !== 4) throw new Error("样本须含四面旗");
      applyOpening(sample, `载入文件 ${file.name}`);
    } catch (err) {
      log(`载入样本失败：${err.message}`);
    }
    fileLoad.value = "";
  });

  document.querySelectorAll("input[name=view]").forEach((radio) => {
    radio.addEventListener("change", () => {
      state.view = radio.value;
    });
  });

  els.btnPlay.addEventListener("click", () => {
    state.playing = !state.playing;
    els.btnPlay.textContent = state.playing ? "暂停动画" : "播放动画";
  });

  const [opening, reference] = await Promise.all([
    fetch(SAMPLE_URL).then((r) => r.json()),
    fetch(REFERENCE_URL).then((r) => r.json()),
  ]);
  state.original = opening;
  state.reference = reference;
  applyOpening(JSON.parse(JSON.stringify(opening)), "可编辑样本");
  requestAnimationFrame(frame);
}

if (typeof document !== "undefined") {
  main().catch((err) => {
    const ul = document.getElementById("log");
    if (ul) {
      const li = document.createElement("li");
      li.textContent = `初始化失败：${err.message}`;
      ul.prepend(li);
    }
  });
}
