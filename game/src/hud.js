// Embervale Wilds — HUD, minimap, full map, title and victory screens.
import { LANDMARKS, WORLD_W, WORLD_H, landmark } from "./world.js";
import { clamp } from "./render.js";

const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', system-ui, sans-serif";

function panel(ctx, x, y, w, h, r = 14) {
  ctx.fillStyle = "rgba(18,28,38,.78)";
  ctx.strokeStyle = "rgba(255,214,140,.45)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, color, label) {
  ctx.fillStyle = "rgba(0,0,0,.55)";
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  ctx.fillStyle = color;
  if (frac > 0.01) { ctx.beginPath(); ctx.roundRect(x + 1.5, y + 1.5, (w - 3) * clamp(frac, 0, 1), h - 3, (h - 3) / 2); ctx.fill(); }
  ctx.fillStyle = "#fff6e0"; ctx.font = `bold ${h - 2}px ${SANS}`; ctx.textAlign = "center";
  ctx.fillText(label, x + w / 2, y + h - 3.5);
}

export function drawHud(ctx, s, W, H) {
  const p = s.player;
  // Player card, top-left.
  panel(ctx, 16, 16, 300, 104);
  ctx.fillStyle = "#2e7d6b"; ctx.beginPath(); ctx.arc(52, 58, 27, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#ffd68c"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#f2c79b"; ctx.beginPath(); ctx.arc(52, 54, 13, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#1f5c4e"; ctx.beginPath(); ctx.arc(52, 49, 13.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#e8b34b"; ctx.beginPath(); ctx.ellipse(52, 68, 12, 4.5, 0, 0, 6.29); ctx.fill();
  ctx.textAlign = "left"; ctx.fillStyle = "#fff6e0"; ctx.font = `bold 17.5px ${SERIF}`;
  ctx.fillText("Wren of Emberbrook", 90, 42);
  ctx.fillStyle = "#ffd68c"; ctx.font = `bold 14px ${SANS}`;
  ctx.textAlign = "right"; ctx.fillText(`Lv ${p.level}`, 302, 42); ctx.textAlign = "left";
  bar(ctx, 90, 52, 208, 17, p.hp / p.maxHp, "#e85454", `${Math.ceil(p.hp)} / ${p.maxHp}`);
  bar(ctx, 90, 74, 208, 13, p.stam / 100, "#69c86e", "stamina");
  bar(ctx, 90, 92, 208, 11, p.xp / p.xpNext, "#b48ce8", `XP ${p.xp} / ${p.xpNext}`);

  drawCompass(ctx, s, W);
  drawMinimap(ctx, s, W);
  drawQuestCard(ctx, s, W);
  drawInventory(ctx, s, H);
  drawToasts(ctx, s, W);
  if (s.boss && !s.boss.dead && s.boss.hp < s.boss.maxHp) drawBossBar(ctx, s, W, H);
  if (s.dialogue) drawDialogue(ctx, s, W, H);
  else if (s.prompt) {
    ctx.font = `bold 17px ${SANS}`; ctx.textAlign = "center";
    const w = ctx.measureText(s.prompt).width + 36;
    panel(ctx, W / 2 - w / 2, H - 92, w, 38, 19);
    ctx.fillStyle = "#fff6e0"; ctx.fillText(s.prompt, W / 2, H - 67);
  }
}

function drawCompass(ctx, s, W) {
  const w = 430, x = W / 2 - w / 2, y = 16;
  panel(ctx, x, y, w, 40, 20);
  const heading = Math.atan2(Math.sin(s.player.dir), Math.cos(s.player.dir)); // -PI..PI, 0 = east
  const toCompass = (a) => ((a * 180 / Math.PI) + 90 + 360) % 360; // 0 = north
  const headDeg = toCompass(heading);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 8, y + 4, w - 16, 32, 16); ctx.clip();
  ctx.textAlign = "center";
  for (let deg = 0; deg < 360; deg += 15) {
    let d = deg - headDeg; if (d > 180) d -= 360; if (d < -180) d += 360;
    if (Math.abs(d) > 92) continue;
    const px = W / 2 + d * 2.2;
    const label = { 0: "N", 45: "NE", 90: "E", 135: "SE", 180: "S", 225: "SW", 270: "W", 315: "NW" }[deg];
    if (label) {
      ctx.fillStyle = label === "N" ? "#ff9a8a" : "#fff6e0";
      ctx.font = `bold 16px ${SERIF}`; ctx.fillText(label, px, y + 27);
    } else {
      ctx.fillStyle = "rgba(255,246,224,.5)"; ctx.fillRect(px - 1, y + 22, 2, 8);
    }
  }
  // Landmark and objective ticks.
  const tick = (tx, ty, color, glyph) => {
    const a = Math.atan2(ty - s.player.y, tx - s.player.x);
    let diff = toCompass(a) - headDeg;
    if (diff > 180) diff -= 360; if (diff < -180) diff += 360;
    if (Math.abs(diff) > 92) return;
    ctx.fillStyle = color; ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(glyph, W / 2 + diff * 2.2, y + 16);
  };
  for (const l of LANDMARKS) tick(l.x, l.y, "rgba(255,246,224,.75)", l.icon);
  if (s.objective) tick(s.objective.x, s.objective.y, "#ffd66e", "★");
  ctx.restore();
  ctx.fillStyle = "#ffd66e";
  ctx.beginPath(); ctx.moveTo(W / 2 - 6, y + 2); ctx.lineTo(W / 2 + 6, y + 2); ctx.lineTo(W / 2, y + 11); ctx.closePath(); ctx.fill();
}

function drawMinimap(ctx, s, W) {
  const size = 196, x = W - size - 16, y = 16;
  const mapH = size * WORLD_H / WORLD_W;
  panel(ctx, x - 6, y - 6, size + 12, mapH + 44);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, size, mapH, 10); ctx.clip();
ctx.drawImage(s.ground, 0, 0, WORLD_W / 2, WORLD_H / 2, x, y, size, mapH);
  const mx = (wx) => x + (wx / WORLD_W) * size, my = (wy) => y + (wy / WORLD_H) * mapH;
  for (const l of LANDMARKS) {
    ctx.fillStyle = l.color; ctx.font = `bold 12px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText(l.icon, mx(l.x), my(l.y) + 4);
  }
  for (const sh of s.world.shards) {
    if (sh.taken) continue;
    ctx.fillStyle = "#ff9a3c";
    ctx.beginPath(); ctx.arc(mx(sh.x), my(sh.y), 3, 0, 6.29); ctx.fill();
  }
  if (s.objective) {
    const pulse = 5 + Math.sin(s.t * 4) * 2;
    ctx.strokeStyle = "#ffd66e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(mx(s.objective.x), my(s.objective.y), pulse + 4, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "#ffd66e"; ctx.font = `bold 15px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText("★", mx(s.objective.x), my(s.objective.y) + 5);
  }
  // Player arrow.
  ctx.save(); ctx.translate(mx(s.player.x), my(s.player.y)); ctx.rotate(s.player.dir);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#1f5c4e"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -5); ctx.lineTo(-3, 0); ctx.lineTo(-6, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  const hh = Math.floor(s.time), mm = Math.floor((s.time - hh) * 60);
  const phase = s.time < 5.5 || s.time > 19.5 ? "☾ Night" : s.time < 8 ? "☀ Dawn" : s.time < 17 ? "☀ Day" : "☀ Dusk";
  const weather = { clear: "Clear", rain: "Rain", fog: "Fog" }[s.weather];
  ctx.fillStyle = "#fff6e0"; ctx.font = `bold 14px ${SANS}`; ctx.textAlign = "center";
  ctx.fillText(`${phase} · ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")} · ${weather}`, x + size / 2, y + mapH + 26);
}

const QUESTS = [
  { title: "The Dark Beacon", text: "Speak with Elder Mara in Emberbrook Village." },
  { title: "Ember Shards", text: "Gather 5 ember shards across the vale." },
  { title: "The Alpha Wolf", text: "Defeat the Alpha Wolf in Pinewatch Forest." },
  { title: "Light the Way", text: "Light the beacon at Glimmer Lighthouse." },
  { title: "The Vale Is Safe", text: "The beacon burns again. Roam free, Wren." },
];

function drawQuestCard(ctx, s, W) {
  const q = QUESTS[s.quest], w = 318, x = W - w - 16, y = 214;
  panel(ctx, x, y, w, 112);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffd66e"; ctx.font = `bold 13px ${SANS}`;
  ctx.fillText("★ MAIN QUEST", x + 16, y + 24);
  ctx.fillStyle = "#fff6e0"; ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText(q.title, x + 16, y + 48);
  ctx.fillStyle = "rgba(255,246,224,.85)"; ctx.font = `14.5px ${SANS}`;
  wrapText(ctx, q.text, x + 16, y + 70, w - 32, 19);
  if (s.objective) {
    const dist = Math.round(Math.hypot(s.objective.x - s.player.x, s.objective.y - s.player.y) / 10);
    ctx.fillStyle = "#9fd8ff"; ctx.font = `bold 14px ${SANS}`; ctx.textAlign = "right";
    ctx.fillText(`${dist} m`, x + w - 16, y + 24);
  }
  // Quest chain pips.
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = i < s.quest ? "#69c86e" : i === s.quest ? "#ffd66e" : "rgba(255,246,224,.3)";
    ctx.beginPath(); ctx.arc(x + 20 + i * 22, y + 98, 5, 0, 6.29); ctx.fill();
  }
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = text.split(" "); let line = "", yy = y;
  for (const word of words) {
    if (ctx.measureText(line + word).width > maxW && line) { ctx.fillText(line, x, yy); line = ""; yy += lh; }
    line += word + " ";
  }
  ctx.fillText(line.trim(), x, yy);
}

function drawInventory(ctx, s, H) {
  const p = s.player;
  const chips = [
    ["◆", `${p.shards} / 5 shards`, "#ff9a3c"],
    ["❀", `${p.herbs} moonherbs  [Q heal]`, "#b7f0c0"],
    ["●", `${p.coins} coins`, "#f6c945"],
    ["☠", `${s.stats.kills} foes felled`, "#e8b4b4"],
  ];
  let x = 16; const y = H - 52;
  ctx.font = `bold 15px ${SANS}`; ctx.textAlign = "left";
  for (const [glyph, label, color] of chips) {
    const w = ctx.measureText(label).width + 52;
    panel(ctx, x, y, w, 38, 19);
    ctx.fillStyle = color; ctx.font = `bold 17px ${SANS}`;
    ctx.fillText(glyph, x + 14, y + 25);
    ctx.fillStyle = "#fff6e0"; ctx.font = `bold 15px ${SANS}`;
    ctx.fillText(label, x + 38, y + 25);
    x += w + 10;
  }
  ctx.fillStyle = "rgba(255,246,224,.75)"; ctx.font = `13.5px ${SANS}`;
  ctx.fillText("WASD move · Click / Space swing · Shift sprint · E talk · M map", 18, H - 64);
}

function drawToasts(ctx, s, W) {
  ctx.textAlign = "center";
  s.toasts.forEach((toast, i) => {
    const y = 122 + i * 44;
    ctx.globalAlpha = clamp(toast.life, 0, 1);
    ctx.font = `bold 18px ${SERIF}`;
    const w = ctx.measureText(toast.text).width + 44;
    panel(ctx, W / 2 - w / 2, y - 26, w, 38, 19);
    ctx.fillStyle = toast.color || "#fff6e0";
    ctx.fillText(toast.text, W / 2, y);
    ctx.globalAlpha = 1;
  });
}

function drawBossBar(ctx, s, W, H) {
  const w = 560, x = W / 2 - w / 2, y = H - 118;
  ctx.textAlign = "center"; ctx.fillStyle = "#ffb347"; ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText("☠  Alpha Wolf of Pinewatch  ☠", W / 2, y - 8);
  bar(ctx, x, y, w, 18, s.boss.hp / s.boss.maxHp, "#ff9a3c", `${Math.ceil(s.boss.hp)} / ${s.boss.maxHp}`);
}

function drawDialogue(ctx, s, W, H) {
  const d = s.dialogue, w = Math.min(760, W - 120), x = W / 2 - w / 2, y = H - 168;
  panel(ctx, x, y, w, 128, 18);
  ctx.fillStyle = d.npc.color; ctx.beginPath(); ctx.arc(x + 52, y + 56, 32, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#ffd68c"; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = "#f2c79b"; ctx.beginPath(); ctx.arc(x + 52, y + 50, 15, 0, 6.29); ctx.fill();
  ctx.fillStyle = d.npc.hat; ctx.beginPath(); ctx.arc(x + 52, y + 45, 15.5, Math.PI, 0); ctx.fill();
  ctx.textAlign = "left"; ctx.fillStyle = "#ffd66e"; ctx.font = `bold 18px ${SERIF}`;
  ctx.fillText(d.npc.name, x + 102, y + 40);
  ctx.fillStyle = "#fff6e0"; ctx.font = `17.5px ${SERIF}`;
  wrapText(ctx, "“" + d.npc.lines[d.line] + "”", x + 102, y + 68, w - 130, 24);
  ctx.fillStyle = "rgba(255,246,224,.65)"; ctx.font = `13px ${SANS}`; ctx.textAlign = "right";
  ctx.fillText(d.line + 1 < d.npc.lines.length ? "E / Click ▸" : "E / Click — close", x + w - 18, y + 112);
}

export function drawMapOverlay(ctx, s, W, H) {
  ctx.fillStyle = "rgba(10,18,28,.72)"; ctx.fillRect(0, 0, W, H);
  const mw = Math.min(W - 140, (H - 150) * WORLD_W / WORLD_H), mh = mw * WORLD_H / WORLD_W;
  const x = W / 2 - mw / 2, y = H / 2 - mh / 2 + 16;
  panel(ctx, x - 18, y - 58, mw + 36, mh + 96, 20);
  ctx.textAlign = "center"; ctx.fillStyle = "#fff6e0"; ctx.font = `bold 30px ${SERIF}`;
  ctx.fillText("✦  The Embervale  ✦", W / 2, y - 22);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, mw, mh, 12); ctx.clip();
  ctx.drawImage(s.ground, 0, 0, WORLD_W / 2, WORLD_H / 2, x, y, mw, mh);
  const mx = (wx) => x + (wx / WORLD_W) * mw, my = (wy) => y + (wy / WORLD_H) * mh;
  // Route to the objective.
  if (s.objective) {
    ctx.strokeStyle = "rgba(255,214,110,.95)"; ctx.lineWidth = 3.5; ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -s.t * 26;
    ctx.beginPath(); ctx.moveTo(mx(s.player.x), my(s.player.y));
    const midX = (mx(s.player.x) + mx(s.objective.x)) / 2, midY = Math.min(my(s.player.y), my(s.objective.y)) - 46;
    ctx.quadraticCurveTo(midX, midY, mx(s.objective.x), my(s.objective.y)); ctx.stroke();
    ctx.setLineDash([]);
  }
  for (const l of LANDMARKS) {
    ctx.fillStyle = "rgba(18,28,38,.72)";
    ctx.font = `bold 14px ${SANS}`;
    const label = `${l.icon} ${l.name}`;
    const w = ctx.measureText(label).width + 16;
    ctx.beginPath(); ctx.roundRect(mx(l.x) - w / 2, my(l.y) - 13, w, 25, 12); ctx.fill();
    ctx.fillStyle = l.color; ctx.textAlign = "center";
    ctx.fillText(label, mx(l.x), my(l.y) + 5);
  }
  for (const sh of s.world.shards) {
    if (sh.taken) continue;
    ctx.fillStyle = "#ff9a3c"; ctx.font = `bold 15px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText("◆", mx(sh.x), my(sh.y) + 5);
  }
  if (s.objective) {
    ctx.strokeStyle = "#ffd66e"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(mx(s.objective.x), my(s.objective.y), 17 + Math.sin(s.t * 4) * 3, 0, 6.29); ctx.stroke();
    ctx.fillStyle = "#ffd66e"; ctx.font = `bold 22px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText("★", mx(s.objective.x), my(s.objective.y) + 8);
  }
  ctx.save(); ctx.translate(mx(s.player.x), my(s.player.y)); ctx.rotate(s.player.dir);
  ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#1f5c4e"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-9, -7); ctx.lineTo(-4, 0); ctx.lineTo(-9, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.fillStyle = "rgba(255,246,224,.8)"; ctx.font = `14.5px ${SANS}`; ctx.textAlign = "center";
  ctx.fillText("★ objective   ◆ ember shard   —   M / Esc to close", W / 2, y + mh + 30);
}

export function drawTitle(ctx, s, W, H) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, "rgba(12,22,38,.18)"); grad.addColorStop(1, "rgba(12,22,38,.62)");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd66e"; ctx.font = `bold 21px ${SANS}`;
  ctx.fillText("✦  A N   O P E N - W O R L D   A D V E N T U R E  ✦", W / 2, H * 0.2);
  ctx.font = `bold 92px ${SERIF}`;
  ctx.fillStyle = "rgba(10,18,28,.55)"; ctx.fillText("Embervale Wilds", W / 2 + 4, H * 0.2 + 92);
  ctx.fillStyle = "#fff6e0"; ctx.fillText("Embervale Wilds", W / 2, H * 0.2 + 88);
  ctx.font = `italic 22px ${SERIF}`; ctx.fillStyle = "#ffe9bb";
  ctx.fillText("The beacon is dark. The vale is wide. Gather the embers, still the wolf, light the way home.", W / 2, H * 0.2 + 134);
  const pulse = 0.72 + Math.sin(s.t * 3) * 0.28;
  ctx.globalAlpha = pulse;
  panel(ctx, W / 2 - 190, H * 0.68, 380, 58, 29);
  ctx.fillStyle = "#fff6e0"; ctx.font = `bold 24px ${SERIF}`;
  ctx.fillText("Click or press Enter to begin", W / 2, H * 0.68 + 38);
  ctx.globalAlpha = 1;
  ctx.font = `16px ${SANS}`; ctx.fillStyle = "rgba(255,246,224,.88)";
  ctx.fillText("WASD / arrows — roam    ·    Mouse click / Space — swing    ·    Shift — sprint", W / 2, H * 0.68 + 96);
  ctx.fillText("E — talk & gather    ·    Q — eat moonherb    ·    M — map of the vale", W / 2, H * 0.68 + 122);
}

export function drawVictory(ctx, s, W, H) {
  ctx.fillStyle = "rgba(10,18,32,.55)"; ctx.fillRect(0, 0, W, H);
  const w = 620, h = 430, x = W / 2 - w / 2, y = H / 2 - h / 2;
  panel(ctx, x, y, w, h, 24);
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd66e"; ctx.font = `bold 44px ${SERIF}`;
  ctx.fillText("✦ The Beacon Burns ✦", W / 2, y + 76);
  ctx.fillStyle = "#fff6e0"; ctx.font = `italic 19px ${SERIF}`;
  ctx.fillText("Ships will find the shore again, and Emberbrook sleeps safe.", W / 2, y + 112);
  const mins = Math.floor(s.stats.time / 60), secs = Math.floor(s.stats.time % 60);
  const rows = [
    ["Time in the vale", `${mins}:${String(secs).padStart(2, "0")}`],
    ["Level reached", `${s.player.level}`],
    ["Ember shards gathered", `${s.player.shards} / 7`],
    ["Foes felled", `${s.stats.kills}`],
    ["Coins collected", `${s.player.coins}`],
    ["Landmarks discovered", `${s.stats.discovered.size} / ${LANDMARKS.length}`],
  ];
  ctx.font = `19px ${SANS}`;
  rows.forEach(([label, value], i) => {
    const yy = y + 162 + i * 36;
    ctx.textAlign = "left"; ctx.fillStyle = "rgba(255,246,224,.82)"; ctx.fillText(label, x + 90, yy);
    ctx.textAlign = "right"; ctx.fillStyle = "#ffd68c"; ctx.font = `bold 19px ${SANS}`;
    ctx.fillText(value, x + w - 90, yy); ctx.font = `19px ${SANS}`;
  });
  ctx.textAlign = "center"; ctx.fillStyle = "#fff6e0"; ctx.font = `bold 19px ${SERIF}`;
  ctx.fillText("Press Enter to keep roaming the vale", W / 2, y + h - 34);
}

export { landmark };
