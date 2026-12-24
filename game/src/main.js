// Embervale Wilds — game state, input, combat, quests and the main loop.
import { buildWorld, renderGround, landmark, isWater, LANDMARKS, WORLD_W, WORLD_H } from "./world.js";
import { drawScene, clamp } from "./render.js";
import { drawHud, drawMapOverlay, drawTitle, drawVictory } from "./hud.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusEl = document.getElementById("status");
let W = 1280, H = 720;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener("resize", resize); resize();

const world = buildWorld();
const state = {
  world, ground: renderGround(),
  mode: "title", t: 0, time: 9.4, weather: "clear", weatherTimer: 70,
  cam: { x: 1500, y: 2350 },
  player: {
    x: 1500, y: 2480, dir: -Math.PI / 2, walk: 0, hp: 100, maxHp: 100, stam: 100,
    level: 1, xp: 0, xpNext: 60, shards: 0, herbs: 1, coins: 0,
    swing: 0, swingCd: 0, hurt: 0, vx: 0, vy: 0,
  },
  quest: 0, objective: null, dialogue: null, prompt: null,
  toasts: [], particles: [], floaters: [],
  beaconLit: false, boss: null, victoryTimer: -1,
  stats: { kills: 0, time: 0, discovered: new Set(["village"]) },
};
const s = state, p = s.player;

function toast(text, color = "#fff6e0") {
  s.toasts.push({ text, color, life: 4.2 });
  if (s.toasts.length > 3) s.toasts.shift();
  statusEl.textContent = text;
}
function floater(x, y, text, color) { s.floaters.push({ x, y, text, color, life: 1.1 }); }
function burst(x, y, color, n = 14, speed = 130) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.28, v = speed * (0.35 + Math.random());
    s.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: 2 + Math.random() * 3.4, color, life: 0.7, maxLife: 0.7 });
  }
}

// --- Procedural audio (starts on the first user gesture) ---
let audio = null;
function ensureAudio() {
  if (!audio) { try { audio = new (window.AudioContext || window.webkitAudioContext)(); } catch { audio = null; } }
  if (audio && audio.state === "suspended") audio.resume();
}
function tone(freq, dur, type = "sine", gain = 0.12, slide = 0) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), now = audio.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  g.gain.setValueAtTime(gain, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
  o.connect(g).connect(audio.destination); o.start(now); o.stop(now + dur);
}
const sfx = {
  swing: () => tone(620, 0.12, "triangle", 0.05, -420),
  hit: () => tone(160, 0.14, "square", 0.07, -70),
  hurt: () => tone(220, 0.2, "sawtooth", 0.06, -110),
  pickup: () => { tone(880, 0.12, "sine", 0.09); setTimeout(() => tone(1318, 0.16, "sine", 0.09), 70); },
  coin: () => tone(1568, 0.1, "sine", 0.06),
  quest: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.28, "triangle", 0.1), i * 110)),
  level: () => [659, 880, 1174].forEach((f, i) => setTimeout(() => tone(f, 0.3, "sine", 0.1), i * 90)),
};

// --- Input ---
const keys = new Set();
let mouse = { x: W / 2, y: H / 2, seen: false };
window.addEventListener("keydown", (e) => {
  ensureAudio();
  const k = e.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  keys.add(k);
  if (s.mode === "title" && (k === "enter" || k === " ")) startGame();
  else if (s.mode === "win" && k === "enter") { s.mode = "play"; }
  else if (k === "m") s.mode = s.mode === "map" ? "play" : s.mode === "play" ? "map" : s.mode;
  else if (k === "escape" && s.mode === "map") s.mode = "play";
  else if (k === " " && s.mode === "play") swing();
  else if (k === "e" && s.mode === "play") interact();
  else if (k === "q" && s.mode === "play") eatHerb();
});
window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY, seen: true }; });
canvas.addEventListener("mousedown", () => {
  ensureAudio();
  if (s.mode === "title") startGame();
  else if (s.mode === "play") { if (s.dialogue) interact(); else swing(); }
  else if (s.mode === "map") s.mode = "play";
});

function startGame() {
  s.mode = "play";
  toast("Welcome to Emberbrook — find Elder Mara (★)", "#ffd66e");
  sfx.quest();
}

function swing() {
  if (p.swingCd > 0 || s.dialogue) return;
  p.swing = 0.22; p.swingCd = 0.34; sfx.swing();
  const foes = [...world.enemies, world.alpha];
  for (const e of foes) {
    if (e.dead) continue;
    const d = Math.hypot(e.x - p.x, e.y - p.y);
    const a = Math.atan2(e.y - p.y, e.x - p.x);
    let diff = Math.abs(a - p.dir); if (diff > Math.PI) diff = 6.283 - diff;
    if (d < 92 + e.r && diff < 1.35) hitEnemy(e);
  }
}

function hitEnemy(e) {
  const crit = Math.random() < 0.16;
  const dmg = Math.round((15 + p.level * 3.5) * (0.85 + Math.random() * 0.4) * (crit ? 1.8 : 1));
  e.hp -= dmg; e.hurt = 0.18; e.state = "chase";
  const a = Math.atan2(e.y - p.y, e.x - p.x);
  e.vx += Math.cos(a) * 190; e.vy += Math.sin(a) * 190;
  floater(e.x, e.y - e.r - 44, crit ? `${dmg} crit!` : `${dmg}`, crit ? "#ffd66e" : "#ffffff");
  burst(e.x, e.y - 18, e.kind === "slime" ? "#9fe8a8" : "#e8d9b0", 10, 110);
  sfx.hit();
  if (e.hp <= 0 && !e.dead) killEnemy(e);
}

function killEnemy(e) {
  e.dead = true; s.stats.kills++;
  burst(e.x, e.y - 16, "#ffd66e", 26, 170);
  floater(e.x, e.y - 70, `+${e.xp} XP`, "#b48ce8");
  gainXp(e.xp);
  if (Math.random() < 0.55) { p.coins += 3 + Math.floor(Math.random() * 6); floater(e.x, e.y - 46, "+coins", "#f6c945"); }
  if (Math.random() < 0.3) { p.herbs++; floater(e.x, e.y - 24, "+moonherb", "#b7f0c0"); }
  if (e.kind === "alpha") {
    toast("The Alpha Wolf is stilled! Pinewatch breathes again.", "#ffd66e");
    if (s.quest === 2) advanceQuest(3);
    sfx.quest();
  } else toast(`${e.name} felled`, "#e8f2d8");
}

function gainXp(amount) {
  p.xp += amount;
  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext; p.level++; p.xpNext = Math.round(p.xpNext * 1.45);
    p.maxHp += 14; p.hp = p.maxHp;
    toast(`Level ${p.level}! Health restored.`, "#b48ce8");
    burst(p.x, p.y - 30, "#b48ce8", 30, 150);
    sfx.level();
  }
}

function eatHerb() {
  if (p.herbs <= 0) { toast("No moonherbs — they glow pale green in the grass.", "#ffb4a2"); return; }
  if (p.hp >= p.maxHp) { toast("Already at full health.", "#e8f2d8"); return; }
  p.herbs--; p.hp = Math.min(p.maxHp, p.hp + 42);
  floater(p.x, p.y - 66, "+42", "#69c86e");
  burst(p.x, p.y - 24, "#b7f0c0", 16, 90);
  sfx.pickup();
}

function advanceQuest(next) {
  s.quest = next;
  const names = ["", "Quest: gather 5 ember shards ◆", "Quest: defeat the Alpha Wolf ☠",
    "Quest: light Glimmer Lighthouse ✦", "The vale is safe ✦"];
  if (names[next]) toast(names[next], "#ffd66e");
  updateObjective();
}

function updateObjective() {
  if (s.quest === 0) { const e = world.npcs[0]; s.objective = { x: e.x, y: e.y }; }
  else if (s.quest === 1) {
    let best = null, bd = 1e9;
    for (const sh of world.shards) {
      if (sh.taken) continue;
      const d = Math.hypot(sh.x - p.x, sh.y - p.y);
      if (d < bd) { bd = d; best = sh; }
    }
    s.objective = best ? { x: best.x, y: best.y } : null;
  } else if (s.quest === 2) s.objective = { x: world.alpha.x, y: world.alpha.y };
  else if (s.quest === 3) { const l = landmark("lighthouse"); s.objective = { x: l.x, y: l.y }; }
  else s.objective = null;
}

function interact() {
  if (s.dialogue) {
    const d = s.dialogue;
    if (d.line + 1 < d.npc.lines.length) { d.line++; return; }
    s.dialogue = null;
    if (d.npc.role === "elder" && s.quest === 0) { advanceQuest(1); sfx.quest(); }
    return;
  }
  const npc = nearestNpc();
  if (npc) { s.dialogue = { npc, line: 0 }; return; }
  const lh = landmark("lighthouse");
  if (Math.hypot(lh.x - p.x, lh.y - p.y) < 150) {
    if (s.quest === 3 && !s.beaconLit) {
      s.beaconLit = true; s.victoryTimer = 1.6;
      toast("The beacon flares to life over the water! ✦", "#ffd66e");
      burst(lh.x, lh.y - 220, "#ffe9a8", 60, 260);
      advanceQuest(4); sfx.quest();
    } else if (!s.beaconLit) toast("The beacon is cold. Elder Mara will know what it needs.", "#9fd8ff");
  }
}

function nearestNpc() {
  let best = null, bd = 96;
  for (const n of world.npcs) {
    const d = Math.hypot(n.x - p.x, n.y - p.y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

// --- Update ---
function collide(x, y, r) {
  x = clamp(x, 60, WORLD_W - 60); y = clamp(y, 60, WORLD_H - 60);
  if (isWater(x, y)) return null;
  const solids = [
    ...world.houses.map((h) => [h.x, h.y, Math.max(h.w, h.h) * 0.42]),
    ...world.pillars.map((pl) => [pl.x, pl.y, 26]),
    [3300, 3450, 62], [1050, 1500, 52], [720, 700, 240], [1500, 2350, 52],
  ];
  for (const [sx, sy, sr] of solids) {
    const d = Math.hypot(x - sx, y - sy);
    if (d < sr + r && d > 0.01) { x = sx + (x - sx) / d * (sr + r); y = sy + (y - sy) / d * (sr + r); }
  }
  return [x, y];
}

function update(dt) {
  s.t += dt;
  for (const toastItem of s.toasts) toastItem.life -= dt;
  s.toasts = s.toasts.filter((t) => t.life > 0);
  for (const pt of s.particles) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 260 * dt; pt.life -= dt; }
  s.particles = s.particles.filter((pt) => pt.life > 0);
  for (const f of s.floaters) { f.y -= 42 * dt; f.life -= dt; }
  s.floaters = s.floaters.filter((f) => f.life > 0);
  if (s.mode !== "play") return;

  s.stats.time += dt;
  s.time = (s.time + dt / 45) % 24; // one game hour per 45 seconds
  s.weatherTimer -= dt;
  if (s.weatherTimer <= 0) {
    s.weatherTimer = 65 + Math.random() * 50;
    s.weather = ["clear", "clear", "clear", "rain", "fog"][Math.floor(Math.random() * 5)];
    if (s.weather === "rain") toast("Rain sweeps over the vale…", "#9fd8ff");
    if (s.weather === "fog") toast("Fog rolls in from the lake…", "#dfe8ee");
  }
  if (s.victoryTimer > 0) { s.victoryTimer -= dt; if (s.victoryTimer <= 0) s.mode = "win"; }

  // Movement: WASD / arrows, sprint on Shift, face the mouse.
  let mx = 0, my = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  if (keys.has("w") || keys.has("arrowup")) my -= 1;
  if (keys.has("s") || keys.has("arrowdown")) my += 1;
  const moving = (mx || my) && !s.dialogue;
  const sprint = (keys.has("shift")) && p.stam > 1 && moving;
  const speed = sprint ? 348 : 218;
  if (sprint) p.stam = Math.max(0, p.stam - 30 * dt);
  else p.stam = Math.min(100, p.stam + 17 * dt);
  if (moving) {
    const len = Math.hypot(mx, my);
    const nx = p.x + (mx / len) * speed * dt, ny = p.y + (my / len) * speed * dt;
    const moved = collide(nx, ny, 16) || collide(nx, p.y, 16) || collide(p.x, ny, 16);
    if (moved) { [p.x, p.y] = moved; }
    p.walk += dt * (sprint ? 13 : 9.5);
    if (!mouse.seen) p.dir = Math.atan2(my, mx);
    if (Math.random() < dt * (sprint ? 9 : 4)) burst(p.x, p.y + 4, "rgba(220,205,170,.9)", 1, 26);
  }
  if (mouse.seen && !s.dialogue)
    p.dir = Math.atan2(mouse.y - H / 2, mouse.x - W / 2);
  p.swing = Math.max(0, p.swing - dt);
  p.swingCd = Math.max(0, p.swingCd - dt);
  p.hurt = Math.max(0, p.hurt - dt);
  if (p.hp < p.maxHp && !world.enemies.some((e) => !e.dead && Math.hypot(e.x - p.x, e.y - p.y) < 260))
    p.hp = Math.min(p.maxHp, p.hp + 1.6 * dt);

  // Camera eases after the player, leaning toward the aim.
  const lookX = mouse.seen ? (mouse.x - W / 2) * 0.14 : 0;
  const lookY = mouse.seen ? (mouse.y - H / 2) * 0.14 : 0;
  s.cam.x += (clamp(p.x + lookX, W / 2 - 160, WORLD_W - W / 2 + 160) - s.cam.x) * Math.min(1, dt * 5);
  s.cam.y += (clamp(p.y + lookY, H / 2 - 120, WORLD_H - H / 2 + 120) - s.cam.y) * Math.min(1, dt * 5);

  updateEnemies(dt);
  updatePickups();
  updateDiscovery();
  updateObjective();

  const npc = nearestNpc();
  const lh = landmark("lighthouse");
  s.prompt = s.dialogue ? null
    : npc ? `E — talk to ${npc.name}`
    : Math.hypot(lh.x - p.x, lh.y - p.y) < 150 && s.quest === 3 ? "E — light the beacon ✦"
    : null;
}

function updateEnemies(dt) {
  const foes = [...world.enemies, world.alpha];
  s.boss = Math.hypot(world.alpha.x - p.x, world.alpha.y - p.y) < 620 && !world.alpha.dead ? world.alpha : null;
  for (const e of foes) {
    if (e.dead) continue;
    e.t += dt; e.hurt = Math.max(0, e.hurt - dt);
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    const aggro = e.kind === "alpha" ? 540 : 330;
    if (d < aggro && !s.dialogue) e.state = "chase";
    else if (d > aggro * 1.7) e.state = "idle";
    let vx = e.vx, vy = e.vy;
    e.vx *= Math.pow(0.0018, dt); e.vy *= Math.pow(0.0018, dt);
    if (e.state === "chase" && d > e.r + 22) {
      e.dir = Math.atan2(p.y - e.y, p.x - e.x);
      vx += Math.cos(e.dir) * e.speed; vy += Math.sin(e.dir) * e.speed;
    } else if (e.state === "idle") {
      if (Math.random() < dt * 0.24) e.dir = Math.random() * 6.28;
      const home = Math.hypot(e.homeX - e.x, e.homeY - e.y);
      if (home > 260) e.dir = Math.atan2(e.homeY - e.y, e.homeX - e.x);
      vx += Math.cos(e.dir) * e.speed * 0.24; vy += Math.sin(e.dir) * e.speed * 0.24;
    }
    const moved = collide(e.x + vx * dt, e.y + vy * dt, e.r * 0.7);
    if (moved) { [e.x, e.y] = moved; }
    // Contact attack with a lunge cooldown.
    e.atkCd = Math.max(0, (e.atkCd || 0) - dt);
    if (d < e.r + 30 && e.atkCd <= 0 && p.hurt <= 0) {
      e.atkCd = 0.95; p.hurt = 0.55;
      p.hp -= e.dmg;
      floater(p.x, p.y - 72, `-${e.dmg}`, "#ff9a8a");
      burst(p.x, p.y - 22, "#ff9a8a", 10, 110);
      sfx.hurt();
      if (p.hp <= 0) respawn();
    }
  }
}

function respawn() {
  p.hp = p.maxHp; p.x = 1500; p.y = 2480; p.coins = Math.max(0, p.coins - 8);
  s.cam.x = p.x; s.cam.y = p.y;
  toast("You wake at the Emberbrook well, minus a few coins…", "#ffb4a2");
}

function updatePickups() {
  for (const sh of world.shards) {
    if (!sh.taken && Math.hypot(sh.x - p.x, sh.y - p.y) < 48) {
      sh.taken = true; p.shards++;
      burst(sh.x, sh.y, "#ff9a3c", 30, 180);
      floater(sh.x, sh.y - 44, "Ember shard!", "#ffb347");
      sfx.pickup();
      if (s.quest === 1 && p.shards >= 5) { advanceQuest(2); sfx.quest(); }
      else toast(`Ember shard gathered (${p.shards} / 5 needed)`, "#ffb347");
    }
  }
  for (const hb of world.herbs) {
    if (!hb.taken && Math.hypot(hb.x - p.x, hb.y - p.y) < 36) {
      hb.taken = true; p.herbs++;
      floater(hb.x, hb.y - 34, "+moonherb", "#b7f0c0"); sfx.coin();
    }
  }
  for (const cn of world.coins) {
    if (!cn.taken && Math.hypot(cn.x - p.x, cn.y - p.y) < 36) {
      cn.taken = true; p.coins++;
      floater(cn.x, cn.y - 30, "+1 coin", "#f6c945"); sfx.coin();
    }
  }
}

function updateDiscovery() {
  for (const l of LANDMARKS) {
    if (!s.stats.discovered.has(l.id) && Math.hypot(l.x - p.x, l.y - p.y) < 430) {
      s.stats.discovered.add(l.id);
      toast(`Discovered: ${l.name} ${l.icon}`, "#9fd8ff");
      gainXp(12);
    }
  }
}

// --- Screenshot staging (?shot=cover|forest|map|night) ---
function stageShot(name) {
  s.mode = "play";
  if (name === "cover") {
    Object.assign(p, { x: 1500, y: 2430, dir: -0.5, level: 3, hp: 112, maxHp: 128, xp: 84, xpNext: 126, shards: 2, herbs: 3, coins: 27 });
    world.shards[4].taken = world.shards[2].taken = true;
    s.quest = 1; s.time = 17.55; s.weather = "clear";
    s.stats.kills = 9; s.stats.discovered = new Set(["village", "windmill", "ruins"]);
    toast("Quest updated: gather 5 ember shards ◆", "#ffd66e");
  } else if (name === "forest") {
    Object.assign(p, { x: 2276, y: 762, dir: -0.35, level: 5, hp: 96, maxHp: 156, xp: 150, xpNext: 264, shards: 5, herbs: 2, coins: 41, swing: 0.13 });
    world.shards.slice(0, 5).forEach((sh) => { sh.taken = true; });
    const a = world.alpha;
    Object.assign(a, { x: 2436, y: 672, hp: 148, state: "chase", dir: 2.75 });
    world.enemies.filter((e) => e.kind === "wolf").slice(0, 2).forEach((e, i) => {
      Object.assign(e, { x: 2190 + i * 260, y: 640 + i * 150, hp: e.maxHp * 0.6, state: "chase", dir: i ? 2.4 : 0.5 });
    });
    s.quest = 2; s.time = 17.95; s.weather = "clear"; s.boss = a;
    s.stats.kills = 17;
    floater(a.x, a.y - 96, "23 crit!", "#ffd66e");
    floater(p.x + 40, p.y - 80, "+26 XP", "#b48ce8");
    burst(a.x - 30, a.y - 30, "#ffd66e", 16, 130);
    toast("The Alpha Wolf lunges from the pines!", "#ffb347");
  } else if (name === "map") {
    Object.assign(p, { x: 1650, y: 2260, dir: 0.4, level: 4, hp: 128, maxHp: 142, xp: 60, xpNext: 182, shards: 3, herbs: 4, coins: 33 });
    world.shards[4].taken = world.shards[2].taken = world.shards[5].taken = true;
    s.quest = 1; s.time = 11.2; s.mode = "map";
    s.stats.discovered = new Set(["village", "windmill", "ruins", "forest", "lake"]);
  } else if (name === "night") {
    Object.assign(p, { x: 3208, y: 3372, dir: -0.7, level: 6, hp: 170, maxHp: 170, xp: 40, xpNext: 383, shards: 6, herbs: 3, coins: 58 });
    world.shards.slice(0, 6).forEach((sh) => { sh.taken = true; });
    world.alpha.dead = true; s.beaconLit = true; s.quest = 4;
    s.time = 21.6; s.weather = "clear"; s.stats.kills = 24;
    s.stats.discovered = new Set(LANDMARKS.map((l) => l.id));
    toast("The beacon burns again over the water ✦", "#ffd66e");
  }
  s.cam.x = p.x; s.cam.y = name === "night" ? p.y - 86 : p.y;
  updateObjective();
}

const shot = new URLSearchParams(location.search).get("shot");
if (shot) stageShot(shot); else updateObjective();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt);
  drawScene(ctx, s, W, H);
  if (s.mode === "title") drawTitle(ctx, s, W, H);
  else if (s.mode === "map") drawMapOverlay(ctx, s, W, H);
  else {
    drawHud(ctx, s, W, H);
    if (s.mode === "win") drawVictory(ctx, s, W, H);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
