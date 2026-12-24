// Embervale Wilds — scene rendering: terrain, landmarks, actors, light.
import { WORLD_W, WORLD_H } from "./world.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function drawScene(ctx, s, W, H) {
  const cam = s.cam;
  ctx.fillStyle = "#79b657"; ctx.fillRect(0, 0, W, H);
  // Ground slice (pre-rendered at half scale).
  ctx.drawImage(s.ground, (cam.x - W / 2) / 2, (cam.y - H / 2) / 2, W / 2, H / 2, 0, 0, W, H);
  const X = (x) => x - cam.x + W / 2, Y = (y) => y - cam.y + H / 2;
  const seen = (x, y, m = 220) => x > cam.x - W / 2 - m && x < cam.x + W / 2 + m && y > cam.y - H / 2 - m && y < cam.y + H / 2 + m;

  // Grass tufts and wildflowers.
  ctx.lineWidth = 2;
  for (const t of s.world.tufts) {
    if (!seen(t.x, t.y, 40)) continue;
    ctx.strokeStyle = "rgba(46,110,52,.55)";
    const x = X(t.x), y = Y(t.y), k = t.s;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 4 * k, y - 9 * k);
    ctx.moveTo(x + 3 * k, y); ctx.lineTo(x + 3 * k, y - 11 * k);
    ctx.moveTo(x + 6 * k, y); ctx.lineTo(x + 10 * k, y - 8 * k);
    ctx.stroke();
  }
  for (const f of s.world.flowers) {
    if (!seen(f.x, f.y, 40)) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 3.2, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#fff7d6";
    ctx.beginPath(); ctx.arc(X(f.x), Y(f.y), 1.3, 0, 6.29); ctx.fill();
  }

  // Water sparkle on the lake and sea.
  ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 2.5;
  for (let i = 0; i < 26; i++) {
    const wx = 3300 + ((i * 173 + Math.floor(s.t * 14)) % 900);
    const wy = 2380 + ((i * 211) % 540);
    if (!seen(wx, wy, 60)) continue;
    ctx.beginPath(); ctx.arc(X(wx), Y(wy), 12 + (i % 4) * 5, 0.15, 1.5); ctx.stroke();
  }

  // Collectibles with a soft bob and glow.
  const bob = Math.sin(s.t * 3) * 4;
  for (const sh of s.world.shards) {
    if (sh.taken || !seen(sh.x, sh.y)) continue;
    const x = X(sh.x), y = Y(sh.y) + bob;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 46);
    glow.addColorStop(0, "rgba(255,170,60,.75)"); glow.addColorStop(1, "rgba(255,170,60,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, 46, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#ff9a3c"; ctx.strokeStyle = "#fff0d0"; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - 20); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 20); ctx.lineTo(x - 11, y);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#ffe3ae";
    ctx.beginPath(); ctx.moveTo(x, y - 20); ctx.lineTo(x + 11, y); ctx.lineTo(x, y); ctx.closePath(); ctx.fill();
  }
  for (const hb of s.world.herbs) {
    if (hb.taken || !seen(hb.x, hb.y, 60)) continue;
    const x = X(hb.x), y = Y(hb.y);
    ctx.strokeStyle = "#3f8e4d"; ctx.lineWidth = 2.5;
    for (const dx of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(x + dx, y); ctx.quadraticCurveTo(x + dx * 1.6, y - 12, x + dx * 2, y - 18); ctx.stroke(); }
    ctx.fillStyle = "#b7f0c0"; ctx.beginPath(); ctx.arc(x, y - 20 + bob * 0.4, 4.5, 0, 6.29); ctx.fill();
  }
  for (const cn of s.world.coins) {
    if (cn.taken || !seen(cn.x, cn.y, 60)) continue;
    const x = X(cn.x), y = Y(cn.y) + bob * 0.6;
    ctx.fillStyle = "#f6c945"; ctx.strokeStyle = "#b8860b"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.ellipse(x, y, 7, 7 * Math.abs(Math.cos(s.t * 2.4 + cn.x)) + 1.5, 0, 0, 6.29); ctx.fill(); ctx.stroke();
  }

  // Everything tall, y-sorted so the player walks behind roofs and pines.
  const drawables = [];
  const add = (y, fn) => drawables.push([y, fn]);
  for (const tr of s.world.trees) if (seen(tr.x, tr.y, 260)) add(tr.y, () => drawTree(ctx, X(tr.x), Y(tr.y), tr, s.t));
  for (const r of s.world.rocks) if (seen(r.x, r.y)) add(r.y, () => drawRock(ctx, X(r.x), Y(r.y), r));
  for (const c of s.world.cacti) if (seen(c.x, c.y)) add(c.y, () => drawCactus(ctx, X(c.x), Y(c.y), c));
  for (const h of s.world.houses) if (seen(h.x, h.y, 320)) add(h.y + h.h / 2, () => drawHouse(ctx, X(h.x), Y(h.y), h, s));
  for (const p of s.world.pillars) if (seen(p.x, p.y, 320)) add(p.y, () => drawPillar(ctx, X(p.x), Y(p.y), p));
  if (seen(720, 620, 900)) add(760, () => drawPeak(ctx, X(720), Y(620)));
  if (seen(1050, 1500, 700)) add(1560, () => drawWindmill(ctx, X(1050), Y(1500), s.t));
  if (seen(3300, 3450, 800)) add(3520, () => drawLighthouse(ctx, X(3300), Y(3450), s));
  if (seen(1500, 2350, 500)) add(2390, () => drawWell(ctx, X(1500), Y(2350)));
  for (const n of s.world.npcs) if (seen(n.x, n.y)) add(n.y, () => drawPerson(ctx, X(n.x), Y(n.y), n, s.t, false));
  for (const e of s.world.enemies) if (!e.dead && seen(e.x, e.y)) add(e.y, () => drawEnemy(ctx, X(e.x), Y(e.y), e, s.t));
  const alpha = s.world.alpha;
  if (!alpha.dead && seen(alpha.x, alpha.y, 400)) add(alpha.y, () => drawEnemy(ctx, X(alpha.x), Y(alpha.y), alpha, s.t));
  add(s.player.y, () => drawPlayer(ctx, X(s.player.x), Y(s.player.y), s));
  drawables.sort((a, b) => a[0] - b[0]).forEach(([, fn]) => fn());

  // Objective beacon: a pillar of light you can navigate by.
  if (s.objective && seen(s.objective.x, s.objective.y, 900)) {
    const x = X(s.objective.x), y = Y(s.objective.y);
    const grad = ctx.createLinearGradient(0, y - 340, 0, y);
    grad.addColorStop(0, "rgba(255,214,110,0)"); grad.addColorStop(1, "rgba(255,214,110,.4)");
    ctx.fillStyle = grad; ctx.fillRect(x - 13, y - 340, 26, 340);
    ctx.fillStyle = "#ffd66e"; ctx.font = "bold 26px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillText("★", x, y - 66 + Math.sin(s.t * 2.6) * 6);
  }

  drawParticles(ctx, s, X, Y);
  drawFloaters(ctx, s, X, Y);
  drawWeather(ctx, s, W, H);
  drawLighting(ctx, s, W, H, X, Y);

  // Vignette.
  const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.42, W / 2, H / 2, H * 0.95);
  vg.addColorStop(0, "rgba(10,16,24,0)"); vg.addColorStop(1, "rgba(10,16,24,.34)");
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
}

function shadow(ctx, x, y, rx, ry) {
  ctx.fillStyle = "rgba(20,40,25,.28)";
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.29); ctx.fill();
}

function drawTree(ctx, x, y, tr, t) {
  const s = tr.s, sway = Math.sin(t * 0.9 + tr.x * 0.01) * 2;
  shadow(ctx, x + 14 * s, y + 6, 34 * s, 11 * s);
  ctx.fillStyle = "#6d4a2f";
  ctx.fillRect(x - 4 * s, y - 34 * s, 8 * s, 36 * s);
  if (tr.kind === "oak") {
    const greens = ["#4e8f3f", "#5da34a", "#6fb457"];
    [[0, -78, 46], [-34, -52, 34], [34, -52, 34], [0, -48, 38]].forEach(([dx, dy, r], i) => {
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath(); ctx.arc(x + dx * s + sway, y + dy * s, r * s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = "rgba(255,240,180,.35)";
    ctx.beginPath(); ctx.arc(x - 16 * s + sway, y - 92 * s, 20 * s, 0, 6.29); ctx.fill();
  } else {
    const layers = tr.kind === "snowpine" ? ["#3d6d5e", "#4a7d6a", "#5b8f79"] : ["#2f6b3e", "#3a7d49", "#478f55"];
    for (let i = 0; i < 3; i++) {
      const w = (58 - i * 14) * s, top = y - (66 + i * 40) * s, base = y - (18 + i * 38) * s;
      ctx.fillStyle = layers[i];
      ctx.beginPath();
      ctx.moveTo(x + sway * (i + 1) * 0.5, top); ctx.lineTo(x - w / 2, base); ctx.lineTo(x + w / 2, base);
      ctx.closePath(); ctx.fill();
    }
    if (tr.kind === "snowpine") {
      ctx.fillStyle = "rgba(255,255,255,.85)";
      ctx.beginPath();
      ctx.moveTo(x + sway * 1.5, y - 146 * s); ctx.lineTo(x - 13 * s, y - 112 * s); ctx.lineTo(x + 13 * s, y - 112 * s);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawRock(ctx, x, y, r) {
  shadow(ctx, x + 6, y + 4, 22 * r.s, 8 * r.s);
  ctx.fillStyle = "#8d97a3";
  ctx.beginPath();
  ctx.moveTo(x - 20 * r.s, y); ctx.lineTo(x - 12 * r.s, y - 20 * r.s); ctx.lineTo(x + 6 * r.s, y - 27 * r.s);
  ctx.lineTo(x + 20 * r.s, y - 8 * r.s); ctx.lineTo(x + 16 * r.s, y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#aab4bf";
  ctx.beginPath();
  ctx.moveTo(x - 12 * r.s, y - 20 * r.s); ctx.lineTo(x + 6 * r.s, y - 27 * r.s); ctx.lineTo(x + 8 * r.s, y - 10 * r.s);
  ctx.lineTo(x - 4 * r.s, y - 8 * r.s); ctx.closePath(); ctx.fill();
}

function drawCactus(ctx, x, y, c) {
  shadow(ctx, x + 8, y + 4, 18 * c.s, 7 * c.s);
  ctx.fillStyle = "#4e8f5a"; ctx.strokeStyle = "#3c7347"; ctx.lineWidth = 2;
  const w = 15 * c.s, h = 64 * c.s;
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h, w, h, w / 2); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(x - w * 1.5, y - h * 0.72, w * 0.7, h * 0.34, w * 0.35); ctx.fill();
  ctx.beginPath(); ctx.roundRect(x + w * 0.8, y - h * 0.85, w * 0.7, h * 0.4, w * 0.35); ctx.fill();
  ctx.fillStyle = "#ff8fab"; ctx.beginPath(); ctx.arc(x, y - h - 3, 4.5, 0, 6.29); ctx.fill();
}

function drawHouse(ctx, x, y, h, s) {
  const w = h.w, hh = h.h, night = s.time < 6.2 || s.time > 18.6;
  shadow(ctx, x + 16, y + hh / 2 + 8, w * 0.62, 16);
  ctx.fillStyle = "#f2e3c4"; ctx.fillRect(x - w / 2, y - hh / 2, w, hh);
  ctx.fillStyle = "#e3d0aa"; ctx.fillRect(x - w / 2, y + hh / 2 - 14, w, 14);
  ctx.strokeStyle = "rgba(120,90,55,.5)"; ctx.lineWidth = 3;
  ctx.strokeRect(x - w / 2, y - hh / 2, w, hh);
  // Roof with ridge and shingle lines.
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - w / 2 - 16, y - hh / 2 + 6); ctx.lineTo(x, y - hh / 2 - 52); ctx.lineTo(x + w / 2 + 16, y - hh / 2 + 6);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(0,0,0,.18)"; ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const yy = y - hh / 2 + 6 - i * 13, spread = (w / 2 + 16) * (1 - i * 0.22);
    ctx.beginPath(); ctx.moveTo(x - spread, yy); ctx.lineTo(x + spread, yy); ctx.stroke();
  }
  ctx.fillStyle = "#7a5a3a"; ctx.fillRect(x + w / 4, y - hh / 2 - 44, 14, 30); // chimney
  // Door and windows (lit after dark).
  ctx.fillStyle = "#6d4a2f";
  ctx.beginPath(); ctx.roundRect(x - 13, y + hh / 2 - 46, 26, 46, [12, 12, 0, 0]); ctx.fill();
  ctx.fillStyle = "#f6c945"; ctx.beginPath(); ctx.arc(x + 7, y + hh / 2 - 22, 2.6, 0, 6.29); ctx.fill();
  for (const dx of [-w / 3.2, w / 3.2]) {
    ctx.fillStyle = night ? "#ffd98a" : "#bfe3f2";
    ctx.fillRect(x + dx - 11, y - 12, 22, 24);
    ctx.strokeStyle = "#7a5a3a"; ctx.lineWidth = 2.5; ctx.strokeRect(x + dx - 11, y - 12, 22, 24);
    ctx.beginPath(); ctx.moveTo(x + dx, y - 12); ctx.lineTo(x + dx, y + 12); ctx.stroke();
  }
}

function drawPillar(ctx, x, y, p) {
  shadow(ctx, x + 10, y + 5, 26, 9);
  ctx.fillStyle = "#d8cdb2"; ctx.fillRect(x - 13, y - p.h, 26, p.h);
  ctx.fillStyle = "#c4b694"; ctx.fillRect(x + 4, y - p.h, 9, p.h);
  ctx.fillStyle = "#e6dcc2"; ctx.fillRect(x - 17, y - p.h - 10, 34, 12); ctx.fillRect(x - 17, y - 8, 34, 10);
  ctx.strokeStyle = "rgba(110,95,70,.5)"; ctx.lineWidth = 2;
  for (const dx of [-7, 0, 7]) { ctx.beginPath(); ctx.moveTo(x + dx, y - p.h + 6); ctx.lineTo(x + dx, y - 12); ctx.stroke(); }
  if (p.broken) { ctx.fillStyle = "#cfc2a2"; ctx.beginPath(); ctx.ellipse(x + 26, y - 6, 15, 9, 0.4, 0, 6.29); ctx.fill(); }
}

function drawPeak(ctx, x, y) {
  shadow(ctx, x + 60, y + 190, 330, 44);
  const grad = ctx.createLinearGradient(x - 340, y, x + 340, y);
  grad.addColorStop(0, "#7d8fa3"); grad.addColorStop(0.5, "#a9bccd"); grad.addColorStop(1, "#6d7f94");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x - 360, y + 200); ctx.lineTo(x - 120, y - 60); ctx.lineTo(x, y - 300);
  ctx.lineTo(x + 150, y - 40); ctx.lineTo(x + 360, y + 200); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(x - 62, y - 178); ctx.lineTo(x, y - 300); ctx.lineTo(x + 70, y - 168);
  ctx.lineTo(x + 34, y - 196); ctx.lineTo(x + 4, y - 160); ctx.lineTo(x - 30, y - 198);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(70,90,110,.45)"; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y - 300); ctx.lineTo(x - 40, y + 40); ctx.lineTo(x - 120, y + 200); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 10, y - 280); ctx.lineTo(x + 90, y + 30); ctx.lineTo(x + 170, y + 200); ctx.stroke();
}

function drawWindmill(ctx, x, y, t) {
  shadow(ctx, x + 30, y + 70, 90, 20);
  ctx.fillStyle = "#e8dcc0";
  ctx.beginPath(); ctx.moveTo(x - 44, y + 70); ctx.lineTo(x - 26, y - 110); ctx.lineTo(x + 26, y - 110); ctx.lineTo(x + 44, y + 70); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#a03d4e";
  ctx.beginPath(); ctx.moveTo(x - 36, y - 108); ctx.lineTo(x, y - 158); ctx.lineTo(x + 36, y - 108); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#6d4a2f"; ctx.beginPath(); ctx.roundRect(x - 12, y + 24, 24, 46, [11, 11, 0, 0]); ctx.fill();
  ctx.fillStyle = "#bfe3f2"; ctx.fillRect(x - 9, y - 70, 18, 20);
  const a = t * 0.55;
  ctx.save(); ctx.translate(x, y - 128); ctx.rotate(a);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = "#f4ecd8"; ctx.strokeStyle = "#8a7a5a"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(10, -96); ctx.lineTo(30, -96); ctx.lineTo(8, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = "#6d4a2f"; ctx.beginPath(); ctx.arc(x, y - 128, 8, 0, 6.29); ctx.fill();
}

function drawLighthouse(ctx, x, y, s) {
  shadow(ctx, x + 30, y + 84, 100, 22);
  ctx.fillStyle = "#8d97a3";
  ctx.beginPath(); ctx.ellipse(x, y + 76, 92, 30, 0, 0, 6.29); ctx.fill();
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i % 2 ? "#c94f4f" : "#f4efe2";
    const wTop = 34 - i * 2.4, wBot = 36.4 - i * 2.4, yTop = y + 70 - (i + 1) * 52, yBot = y + 70 - i * 52;
    ctx.beginPath();
    ctx.moveTo(x - wBot, yBot); ctx.lineTo(x - wTop, yTop); ctx.lineTo(x + wTop, yTop); ctx.lineTo(x + wBot, yBot);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = "#3a4452"; ctx.fillRect(x - 30, y - 202, 60, 14);
  ctx.fillStyle = s.beaconLit ? "#ffe9a8" : "#9fb6c4";
  ctx.fillRect(x - 20, y - 238, 40, 36);
  ctx.strokeStyle = "#3a4452"; ctx.lineWidth = 3; ctx.strokeRect(x - 20, y - 238, 40, 36);
  ctx.fillStyle = "#c94f4f";
  ctx.beginPath(); ctx.moveTo(x - 28, y - 238); ctx.lineTo(x, y - 274); ctx.lineTo(x + 28, y - 238); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#5d4a35"; ctx.beginPath(); ctx.roundRect(x - 11, y + 28, 22, 42, [10, 10, 0, 0]); ctx.fill();
  if (s.beaconLit) {
    const a = s.t * 0.5;
    for (const dir of [a, a + Math.PI]) {
      const grad = ctx.createLinearGradient(x, y - 220, x + Math.cos(dir) * 620, y - 220 + Math.sin(dir) * 190);
      grad.addColorStop(0, "rgba(255,233,168,.55)"); grad.addColorStop(1, "rgba(255,233,168,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(x, y - 220);
      ctx.lineTo(x + Math.cos(dir - 0.09) * 620, y - 220 + Math.sin(dir - 0.09) * 620);
      ctx.lineTo(x + Math.cos(dir + 0.09) * 620, y - 220 + Math.sin(dir + 0.09) * 620);
      ctx.closePath(); ctx.fill();
    }
  }
}

function drawWell(ctx, x, y) {
  shadow(ctx, x + 10, y + 30, 52, 15);
  ctx.fillStyle = "#9aa5b1"; ctx.beginPath(); ctx.ellipse(x, y + 16, 46, 24, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#5f7d94"; ctx.beginPath(); ctx.ellipse(x, y + 12, 36, 17, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = "#7a5a3a"; ctx.fillRect(x - 42, y - 58, 8, 74); ctx.fillRect(x + 34, y - 58, 8, 74);
  ctx.fillStyle = "#b5533c";
  ctx.beginPath(); ctx.moveTo(x - 56, y - 56); ctx.lineTo(x, y - 92); ctx.lineTo(x + 56, y - 56); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#5d4a35"; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(x, y - 58); ctx.lineTo(x, y - 14); ctx.stroke();
  ctx.fillStyle = "#8a6a45"; ctx.fillRect(x - 9, y - 16, 18, 15);
}

export function drawPerson(ctx, x, y, p, t, isPlayer) {
  const walk = p.walk || 0, bob = Math.abs(Math.sin(walk)) * 3;
  shadow(ctx, x, y + 4, 17, 6);
  const flip = Math.cos(p.dir || 0) < 0 ? -1 : 1;
  // Cloak / tunic.
  ctx.fillStyle = p.color;
  ctx.beginPath();
  ctx.moveTo(x - 13, y + 2); ctx.quadraticCurveTo(x - 15, y - 26 - bob, x, y - 30 - bob);
  ctx.quadraticCurveTo(x + 15, y - 26 - bob, x + 13, y + 2);
  ctx.quadraticCurveTo(x, y + 7, x - 13, y + 2); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.16)"; ctx.fillRect(x - 13, y - 12 - bob, 26, 4);
  // Feet.
  ctx.fillStyle = "#4a3626";
  const step = Math.sin(walk) * 7;
  ctx.beginPath(); ctx.ellipse(x - 6 + step, y + 3, 5.5, 3.4, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 6 - step, y + 3, 5.5, 3.4, 0, 0, 6.29); ctx.fill();
  // Head, hair or hat.
  ctx.fillStyle = "#f2c79b";
  ctx.beginPath(); ctx.arc(x, y - 40 - bob, 12.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = p.hat || "#5d4a35";
  ctx.beginPath(); ctx.arc(x, y - 44 - bob, 13, Math.PI * 0.95, Math.PI * 2.05); ctx.fill();
  ctx.fillRect(x - 14, y - 46 - bob, 28, 4.5);
  ctx.fillStyle = "#2e2a26";
  ctx.beginPath(); ctx.arc(x + flip * 4.5, y - 39 - bob, 1.7, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(x + flip * 9.5, y - 39 - bob, 1.7, 0, 6.29); ctx.fill();
  if (!isPlayer && p.name) {
    ctx.font = "600 13px Georgia, serif"; ctx.textAlign = "center";
    ctx.fillStyle = "rgba(16,24,32,.55)";
    const w = ctx.measureText(p.name).width + 14;
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - 78 - bob, w, 19, 9); ctx.fill();
    ctx.fillStyle = "#fff6e0"; ctx.fillText(p.name, x, y - 64 - bob);
    ctx.fillStyle = "#ffd66e"; ctx.font = "bold 15px Georgia, serif";
    ctx.fillText(p.role === "elder" ? "!" : "…", x, y - 84 - bob + Math.sin(t * 3) * 2);
  }
}

function drawPlayer(ctx, x, y, s) {
  const p = s.player;
  if (p.hurt > 0 && Math.floor(s.t * 18) % 2 === 0) ctx.globalAlpha = 0.45;
  drawPerson(ctx, x, y, { ...p, color: "#2e7d6b", hat: "#1f5c4e" }, s.t, true);
  ctx.globalAlpha = 1;
  // Scarf and sword; the swing draws an arc in the facing direction.
  ctx.fillStyle = "#e8b34b";
  ctx.beginPath(); ctx.ellipse(x, y - 29, 11, 4.5, 0, 0, 6.29); ctx.fill();
  const flip = Math.cos(p.dir) < 0 ? -1 : 1;
  if (p.swing > 0) {
    const prog = 1 - p.swing / 0.22;
    const a = p.dir - 1.5 + prog * 2.6;
    ctx.strokeStyle = "rgba(220,240,255,.85)"; ctx.lineWidth = 7; ctx.lineCap = "round";
    ctx.beginPath(); ctx.arc(x, y - 24, 52, p.dir - 1.5, a); ctx.stroke();
    ctx.strokeStyle = "#e8f2f8"; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * 18, y - 24 + Math.sin(a) * 18);
    ctx.lineTo(x + Math.cos(a) * 58, y - 24 + Math.sin(a) * 58); ctx.stroke();
  } else {
    ctx.strokeStyle = "#cfdde8"; ctx.lineWidth = 4; ctx.lineCap = "round";
    ctx.beginPath(); ctx.moveTo(x + flip * 13, y - 18); ctx.lineTo(x + flip * 26, y - 2); ctx.stroke();
    ctx.strokeStyle = "#8a6a45"; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(x + flip * 10, y - 22); ctx.lineTo(x + flip * 14, y - 16); ctx.stroke();
  }
  // Lantern glow after dark.
  if (s.time < 6.4 || s.time > 18.4) {
    const glow = ctx.createRadialGradient(x, y - 20, 8, x, y - 20, 170);
    glow.addColorStop(0, "rgba(255,196,110,.4)"); glow.addColorStop(1, "rgba(255,196,110,0)");
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 20, 170, 0, 6.29); ctx.fill();
  }
}

function drawEnemy(ctx, x, y, e, t) {
  const hurt = e.hurt > 0;
  shadow(ctx, x, y + 4, e.r * 0.95, e.r * 0.32);
  if (e.kind === "slime") {
    const squash = 1 + Math.sin(t * 6 + e.t * 4) * 0.14;
    ctx.fillStyle = hurt ? "#e8ffd8" : "#69b85e";
    ctx.beginPath(); ctx.ellipse(x, y - 14 * squash, 21 / squash, 17 * squash, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(x - 21 / squash, y - 14 * squash, 42 / squash, 14 * squash);
    ctx.fillStyle = "rgba(255,255,255,.5)";
    ctx.beginPath(); ctx.ellipse(x - 8, y - 24 * squash, 7, 4.5, -0.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#20301e";
    ctx.beginPath(); ctx.arc(x - 7, y - 15 * squash, 2.6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + 7, y - 15 * squash, 2.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#20301e"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y - 8 * squash, 5, 0.2, 2.9); ctx.stroke();
  } else if (e.kind === "scorpion") {
    const flip = Math.cos(e.dir) < 0 ? -1 : 1;
    ctx.strokeStyle = hurt ? "#ffe0c0" : "#a86a35"; ctx.lineWidth = 4; ctx.lineCap = "round";
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath(); ctx.moveTo(x + i * 9, y - 6); ctx.lineTo(x + i * 13 - 14, y + 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + i * 9, y - 6); ctx.lineTo(x + i * 13 + 14, y + 4); ctx.stroke();
    }
    ctx.fillStyle = hurt ? "#ffd9a8" : "#c07f3e";
    ctx.beginPath(); ctx.ellipse(x, y - 10, 24, 13, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = "#a86a35"; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(x - flip * 20, y - 12);
    ctx.quadraticCurveTo(x - flip * 40, y - 34, x - flip * 26, y - 48 + Math.sin(t * 4 + e.t) * 4); ctx.stroke();
    ctx.fillStyle = "#8a5527";
    ctx.beginPath(); ctx.arc(x - flip * 26, y - 50 + Math.sin(t * 4 + e.t) * 4, 6, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + flip * 26, y - 8, 8, 0, 6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(x + flip * 24, y - 20, 7, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#2e1c0e";
    ctx.beginPath(); ctx.arc(x + flip * 16, y - 14, 2.4, 0, 6.29); ctx.fill();
  } else {
    // Wolf (and the much larger Alpha).
    const k = e.kind === "alpha" ? 1.65 : 1;
    const flip = Math.cos(e.dir) < 0 ? -1 : 1;
    const run = e.state === "chase" ? Math.sin(t * 13 + e.t * 5) * 6 * k : 0;
    ctx.fillStyle = hurt ? "#f0e6da" : e.kind === "alpha" ? "#453d55" : "#6e7484";
    ctx.beginPath(); ctx.ellipse(x, y - 20 * k, 30 * k, 16 * k, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 7 * k; ctx.lineCap = "round";
    for (const [dx, ph] of [[-18, 0], [-8, 1], [14, 1], [22, 0]]) {
      ctx.beginPath(); ctx.moveTo(x + dx * k, y - 12 * k);
      ctx.lineTo(x + dx * k + (ph ? run : -run), y); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(x - flip * 28 * k, y - 24 * k);
    ctx.quadraticCurveTo(x - flip * 46 * k, y - 34 * k, x - flip * 44 * k, y - 14 * k); ctx.stroke();
    // Head, ears, snout.
    const hx = x + flip * 32 * k, hy = y - 32 * k;
    ctx.beginPath(); ctx.arc(hx, hy, 14 * k, 0, 6.29); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - 9 * k, hy - 9 * k); ctx.lineTo(hx - 6 * k, hy - 22 * k); ctx.lineTo(hx + 1 * k, hy - 11 * k);
    ctx.moveTo(hx + 3 * k, hy - 11 * k); ctx.lineTo(hx + 9 * k, hy - 21 * k); ctx.lineTo(hx + 12 * k, hy - 8 * k);
    ctx.fill();
    ctx.beginPath(); ctx.ellipse(hx + flip * 13 * k, hy + 4 * k, 10 * k, 6.5 * k, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#26222c";
    ctx.beginPath(); ctx.arc(hx + flip * 21 * k, hy + 2 * k, 3.4 * k, 0, 6.29); ctx.fill();
    ctx.fillStyle = e.kind === "alpha" ? "#ffb347" : "#26222c";
    ctx.beginPath(); ctx.arc(hx + flip * 5 * k, hy - 3 * k, 2.6 * k, 0, 6.29); ctx.fill();
    if (e.kind === "alpha") {
      ctx.fillStyle = "#5d5470";
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(x - 24 * k + i * 11 * k, y - 34 * k);
        ctx.lineTo(x - 18 * k + i * 11 * k, y - 52 * k);
        ctx.lineTo(x - 12 * k + i * 11 * k, y - 34 * k); ctx.fill();
      }
    }
  }
  // Health bar once hurt.
  if (e.hp < e.maxHp) {
    const w = Math.max(44, e.r * 2);
    ctx.fillStyle = "rgba(16,24,32,.65)"; ctx.beginPath(); ctx.roundRect(x - w / 2, y - e.r - 34, w, 7, 3.5); ctx.fill();
    ctx.fillStyle = e.kind === "alpha" ? "#ff9a3c" : "#e85454";
    ctx.beginPath(); ctx.roundRect(x - w / 2 + 1, y - e.r - 33, (w - 2) * clamp(e.hp / e.maxHp, 0, 1), 5, 2.5); ctx.fill();
  }
}

function drawParticles(ctx, s, X, Y) {
  for (const p of s.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(X(p.x), Y(p.y), p.r, 0, 6.29); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, s, X, Y) {
  ctx.font = "bold 17px Georgia, serif"; ctx.textAlign = "center";
  for (const f of s.floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = "rgba(16,24,32,.6)"; ctx.fillText(f.text, X(f.x) + 1.5, Y(f.y) + 1.5);
    ctx.fillStyle = f.color; ctx.fillText(f.text, X(f.x), Y(f.y));
  }
  ctx.globalAlpha = 1;
}

function drawWeather(ctx, s, W, H) {
  if (s.weather === "rain") {
    ctx.strokeStyle = "rgba(190,220,245,.55)"; ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i < 130; i++) {
      const x = ((i * 197 + s.t * 620) % (W + 80)) - 40;
      const y = ((i * 149 + s.t * 900) % (H + 60)) - 30;
      ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 17);
    }
    ctx.stroke();
    ctx.fillStyle = "rgba(70,95,120,.16)"; ctx.fillRect(0, 0, W, H);
  } else if (s.weather === "fog") {
    for (let i = 0; i < 7; i++) {
      const x = ((i * 331 + s.t * 26) % (W + 500)) - 250;
      const y = (i * 173) % H;
      const grad = ctx.createRadialGradient(x, y, 20, x, y, 300);
      grad.addColorStop(0, "rgba(235,242,246,.30)"); grad.addColorStop(1, "rgba(235,242,246,0)");
      ctx.fillStyle = grad; ctx.fillRect(x - 300, y - 300, 600, 600);
    }
  }
  // Drifting cloud shadows by day.
  if (s.time > 7 && s.time < 17.5 && s.weather === "clear") {
    for (let i = 0; i < 4; i++) {
      const x = ((i * 613 + s.t * 17) % (W + 700)) - 350;
      const y = ((i * 271) % (H + 200)) - 100;
      const grad = ctx.createRadialGradient(x, y, 30, x, y, 260);
      grad.addColorStop(0, "rgba(30,50,60,.13)"); grad.addColorStop(1, "rgba(30,50,60,0)");
      ctx.fillStyle = grad; ctx.fillRect(x - 260, y - 260, 520, 520);
    }
  }
}

function drawLighting(ctx, s, W, H, X, Y) {
  const t = s.time;
  let dark = 0, tint = null;
  if (t < 5.5 || t > 19.5) { dark = 0.46; tint = "rgba(16,26,58,"; }
  else if (t < 7.5) { dark = 0.46 * (7.5 - t) / 2; tint = "rgba(70,50,90,"; }
  else if (t > 17) { dark = 0.46 * (t - 17) / 2.5; tint = "rgba(120,60,60,"; }
  if (dark > 0.01) { ctx.fillStyle = tint + dark + ")"; ctx.fillRect(0, 0, W, H); }
  if (t > 17 && t < 19.5) { // golden hour wash
    ctx.fillStyle = `rgba(255,150,70,${0.13 * Math.sin((t - 17) / 2.5 * Math.PI)})`;
    ctx.fillRect(0, 0, W, H);
  }
  if (t < 5.5 || t > 19.5) { // stars
    ctx.fillStyle = "rgba(255,255,255,.8)";
    for (let i = 0; i < 90; i++) {
      const x = (i * 389) % W, y = (i * 197) % (H * 0.7);
      ctx.globalAlpha = 0.35 + 0.6 * Math.abs(Math.sin(s.t * 1.4 + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
    // Fireflies near the player.
    ctx.fillStyle = "#ffe98a";
    for (let i = 0; i < 16; i++) {
      const a = s.t * 0.7 + i * 2.4, r = 90 + (i % 5) * 46;
      const x = X(s.player.x + Math.cos(a) * r), y = Y(s.player.y + Math.sin(a * 1.3) * r * 0.6) - 24;
      ctx.globalAlpha = 0.4 + 0.6 * Math.abs(Math.sin(s.t * 2 + i * 1.7));
      ctx.beginPath(); ctx.arc(x, y, 2.4, 0, 6.29); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export { clamp, WORLD_W, WORLD_H };
