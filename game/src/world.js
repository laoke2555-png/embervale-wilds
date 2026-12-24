// Embervale Wilds — world generation: biomes, roads, landmarks, scatter.
// Everything is seeded, so the valley is the same on every visit.

export const WORLD_W = 5200;
export const WORLD_H = 3800;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LANDMARKS = [
  { id: "village", name: "Emberbrook Village", x: 1500, y: 2350, icon: "⌂", color: "#ffd98a" },
  { id: "forest", name: "Pinewatch Forest", x: 2350, y: 760, icon: "♣", color: "#9fe8a8" },
  { id: "peak", name: "Frostpeak", x: 720, y: 620, icon: "▲", color: "#dff2ff" },
  { id: "ruins", name: "Sunken Ruins", x: 2750, y: 1900, icon: "♜", color: "#e8d9b0" },
  { id: "lake", name: "Lake Seral", x: 3750, y: 2650, icon: "≈", color: "#9fd8ff" },
  { id: "dunes", name: "Sunspire Dunes", x: 4450, y: 1150, icon: "☀", color: "#ffcf7a" },
  { id: "lighthouse", name: "Glimmer Lighthouse", x: 3300, y: 3450, icon: "✦", color: "#ffe9a8" },
  { id: "windmill", name: "Windmill Hill", x: 1050, y: 1500, icon: "✿", color: "#ffc4d6" },
];

// Roads connect the landmarks; the route a traveller actually walks.
export const ROADS = [
  ["village", "windmill"], ["windmill", "peak"], ["village", "ruins"],
  ["ruins", "forest"], ["forest", "peak"], ["ruins", "dunes"],
  ["ruins", "lake"], ["village", "lighthouse"], ["lake", "lighthouse"],
  ["forest", "dunes"],
];

export function landmark(id) { return LANDMARKS.find((l) => l.id === id); }

// Biome by position: a soft blend of region weights, returned as a name.
export function biomeAt(x, y) {
  const d = (cx, cy) => Math.hypot(x - cx, y - cy);
  if (d(3750, 2650) < 620) return "lake";
  if (y > 3520) return "coast";
  if (d(720, 620) < 780) return "snow";
  if (x > 3850 && y < 2100) return "desert";
  if (y < 1250 && x > 1500 && x < 3700) return "forest";
  if (d(2750, 1900) < 520) return "ruins";
  return "meadow";
}

const inLake = (x, y) => ((x - 3750) / 560) ** 2 + ((y - 2650) / 400) ** 2 < 1;
export const isWater = (x, y) => inLake(x, y) || y > 3620;

export function buildWorld() {
  const rnd = mulberry32(20261224);
  const trees = [], rocks = [], flowers = [], tufts = [], houses = [], pillars = [], cacti = [];

  for (let i = 0; i < 1500; i++) {
    const x = 80 + rnd() * (WORLD_W - 160), y = 80 + rnd() * (WORLD_H - 160);
    const b = biomeAt(x, y);
    if (isWater(x, y)) continue;
    const density = { forest: 0.92, meadow: 0.34, snow: 0.4, ruins: 0.16, desert: 0.02, lake: 0.25, coast: 0.05 }[b];
    if (rnd() < density && Math.hypot(x - 1500, y - 2350) > 430)
      trees.push({ x, y, s: 0.75 + rnd() * 0.8, kind: b === "snow" ? "snowpine" : b === "forest" ? "pine" : rnd() < 0.4 ? "pine" : "oak", hue: rnd() });
    if (rnd() < 0.16) rocks.push({ x, y, s: 0.5 + rnd() * 1.3, r: rnd() * 6.28 });
    if (b === "desert" && rnd() < 0.3) cacti.push({ x, y, s: 0.7 + rnd() * 0.7 });
    if ((b === "meadow" || b === "lake") && rnd() < 0.5)
      flowers.push({ x, y, c: ["#ffd166", "#ff8fab", "#cdb4f6", "#ffffff", "#ff9e6e"][Math.floor(rnd() * 5)] });
    if (rnd() < 0.7) tufts.push({ x, y, s: 0.6 + rnd() });
  }

  // Emberbrook Village: a ring of cottages around the well and market.
  const roofColors = ["#b5533c", "#8a5a3b", "#6d7f9e", "#a03d4e", "#7a6a4f", "#95502e"];
  const villageSpots = [
    [-300, -190], [-90, -250], [150, -230], [330, -120], [360, 90], [190, 230],
    [-40, 260], [-280, 190], [-380, -20], [40, -60], [-170, 60], [250, 40],
  ];
  villageSpots.forEach(([dx, dy], i) => {
    houses.push({ x: 1500 + dx, y: 2350 + dy, w: 104 + rnd() * 42, h: 82 + rnd() * 28, roof: roofColors[i % roofColors.length], flip: rnd() < 0.5 });
  });
  // A fisher hut by the lake and a hermit cabin in the pines.
  houses.push({ x: 3220, y: 2380, w: 110, h: 84, roof: "#6d7f9e", flip: false });
  houses.push({ x: 2050, y: 980, w: 104, h: 80, roof: "#5d4a35", flip: true });

  // Sunken Ruins: broken colonnade around a cracked plaza.
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    pillars.push({ x: 2750 + Math.cos(a) * 300, y: 1900 + Math.sin(a) * 220, h: 60 + rnd() * 130, broken: rnd() < 0.45 });
  }

  // Ember shards: the quest collectibles, one per far corner of the vale.
  const shards = [
    { x: 760, y: 560, taken: false }, { x: 4480, y: 1080, taken: false },
    { x: 2750, y: 1900, taken: false }, { x: 3980, y: 2420, taken: false },
    { x: 1080, y: 1450, taken: false }, { x: 2350, y: 640, taken: false },
    { x: 3350, y: 3320, taken: false },
  ];
  const herbs = [], coins = [];
  for (let i = 0; i < 46; i++) {
    const x = 150 + rnd() * (WORLD_W - 300), y = 150 + rnd() * (WORLD_H - 300);
    if (!isWater(x, y)) herbs.push({ x, y, taken: false });
  }
  for (let i = 0; i < 60; i++) {
    const a = LANDMARKS[Math.floor(rnd() * LANDMARKS.length)];
    coins.push({ x: a.x + (rnd() - 0.5) * 900, y: a.y + (rnd() - 0.5) * 700, taken: false });
  }

  const npcs = [
    { id: "elder", name: "Elder Mara", x: 1500, y: 2280, color: "#7a4a8e", hat: "#5d3570", role: "elder",
      lines: ["The beacon went dark three nights ago, traveller.", "Gather five ember shards, still the Alpha Wolf, then light Glimmer Lighthouse."] },
    { id: "smith", name: "Bram the Smith", x: 1660, y: 2420, color: "#8a5a3b", hat: "#4a3220", role: "villager",
      lines: ["Mind the slimes east of the ruins. They bounce, but they bite.", "A sprint (Shift) and a swing (click) will see you through."] },
    { id: "fisher", name: "Old Fen", x: 3260, y: 2460, color: "#3d6d8e", hat: "#d9c27a", role: "villager",
      lines: ["Lake Seral keeps a shard on her east shore. Saw it glint myself.", "Rain makes the roads slick, but the fish love it."] },
    { id: "hermit", name: "Wren the Hermit", x: 2090, y: 1050, color: "#4a6d4f", hat: "#33482f", role: "villager",
      lines: ["The Alpha Wolf den is north, where the pines grow tallest.", "Eat a moonherb when you're hurt — press Q. They grow everywhere."] },
    { id: "kid", name: "Pip", x: 1380, y: 2460, color: "#c25e4e", hat: "#e8b34b", role: "villager",
      lines: ["I counted seven shards once! You only need five, though.", "Press M for the big map. The gold star is where to go!"] },
  ];

  const enemies = [];
  const spawn = (kind, cx, cy, n, spread) => {
    for (let i = 0; i < n; i++) {
      const x = cx + (rnd() - 0.5) * spread, y = cy + (rnd() - 0.5) * spread * 0.7;
      if (isWater(x, y)) continue;
      enemies.push(makeEnemy(kind, x, y, rnd));
    }
  };
  spawn("slime", 2750, 2050, 6, 900); spawn("slime", 3600, 2100, 4, 700);
  spawn("wolf", 2350, 900, 6, 1100); spawn("wolf", 900, 900, 4, 800);
  spawn("scorpion", 4450, 1250, 5, 900); spawn("slime", 1900, 2900, 4, 800);
  const alpha = makeEnemy("alpha", 2380, 620, rnd);

  return { trees, rocks, flowers, tufts, houses, pillars, cacti, shards, herbs, coins, npcs, enemies, alpha };
}

export function makeEnemy(kind, x, y, rnd = Math.random) {
  const base = {
    slime: { hp: 30, dmg: 6, speed: 62, xp: 14, r: 20, name: "Moss Slime" },
    wolf: { hp: 55, dmg: 11, speed: 118, xp: 26, r: 24, name: "Pine Wolf" },
    scorpion: { hp: 45, dmg: 14, speed: 84, xp: 30, r: 22, name: "Dune Scorpion" },
    alpha: { hp: 260, dmg: 20, speed: 132, xp: 160, r: 38, name: "Alpha Wolf" },
  }[kind];
  return { kind, x, y, homeX: x, homeY: y, hp: base.hp, maxHp: base.hp, dmg: base.dmg,
    speed: base.speed, xp: base.xp, r: base.r, name: base.name,
    dir: rnd() * 6.28, t: rnd() * 10, state: "idle", hurt: 0, dead: false, vx: 0, vy: 0 };
}

// Pre-render the ground once at half scale: biome washes, roads, water.
export function renderGround() {
  const S = 0.5, c = document.createElement("canvas");
  c.width = WORLD_W * S; c.height = WORLD_H * S;
  const g = c.getContext("2d"); g.scale(S, S);
  const rnd = mulberry32(777);

  const washes = [
    ["#79b657", 0, 0, WORLD_W, WORLD_H],           // meadow base
    ["#5d9c5f", 2350, 700, 2100, 1300],            // pine forest floor
    ["#e8eef2", 720, 620, 1700, 1500],             // snowfield
    ["#e6c98a", 4500, 1050, 1900, 2100],           // dunes
    ["#a8b08a", 2750, 1900, 1150, 900],            // ruins scrub
    ["#8fc46e", 1500, 2350, 1300, 1000],           // village green
    ["#eed9a4", 2600, 3680, 5600, 420],            // south beach
  ];
  for (const [color, x, y, w, h] of washes) {
    const grad = g.createRadialGradient(x, y, 60, x, y, Math.max(w, h) / 2);
    grad.addColorStop(0, color); grad.addColorStop(1, color + "00");
    g.fillStyle = grad; g.fillRect(x - w / 2, y - h / 2, w, h);
  }
  // Mottled patches so no field reads flat.
  const patchColors = ["#6cab4f", "#86c163", "#74b45c", "#93c96f", "#5f9e52"];
  for (let i = 0; i < 2600; i++) {
    const x = rnd() * WORLD_W, y = rnd() * WORLD_H, b = biomeAt(x, y);
    g.fillStyle = b === "desert" ? ["#dfc07e", "#efD69c", "#d9b96f"][i % 3]
      : b === "snow" ? ["#f2f6f9", "#e2ebf1", "#ffffff"][i % 3]
      : b === "forest" ? ["#548f57", "#679e63", "#4c8550"][i % 3]
      : patchColors[i % patchColors.length];
    g.globalAlpha = 0.2;
    g.beginPath(); g.ellipse(x, y, 30 + rnd() * 85, 18 + rnd() * 48, rnd() * 3.14, 0, 6.29); g.fill();
  }
  g.globalAlpha = 1;

  // Lake Seral and the southern sea.
  const water = (draw) => {
    const grad = g.createLinearGradient(0, 2200, 0, WORLD_H);
    grad.addColorStop(0, "#5fb6d9"); grad.addColorStop(1, "#2e7fb8");
    g.fillStyle = grad; draw();
  };
  g.fillStyle = "#eed9a4";
  g.beginPath(); g.ellipse(3750, 2650, 610, 445, 0, 0, 6.29); g.fill();
  water(() => { g.beginPath(); g.ellipse(3750, 2650, 560, 400, 0, 0, 6.29); g.fill(); });
  water(() => g.fillRect(0, 3620, WORLD_W, WORLD_H - 3620));
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 5;
  g.beginPath(); g.ellipse(3750, 2650, 545, 386, 0, 0, 6.29); g.stroke();

  // Dirt roads with a worn centre line.
  for (const [a, b] of ROADS) {
    const A = landmark(a), B = landmark(b);
    const mx = (A.x + B.x) / 2 + (rnd() - 0.5) * 420, my = (A.y + B.y) / 2 + (rnd() - 0.5) * 320;
    for (const [w, style] of [[46, "#c9a86f"], [34, "#d9bc85"], [5, "rgba(160,125,80,.5)"]]) {
      g.strokeStyle = style; g.lineWidth = w; g.lineCap = "round";
      g.beginPath(); g.moveTo(A.x, A.y); g.quadraticCurveTo(mx, my, B.x, B.y); g.stroke();
    }
  }
  // Village plaza and ruins plaza.
  g.fillStyle = "#d9bc85"; g.beginPath(); g.ellipse(1500, 2350, 250, 175, 0, 0, 6.29); g.fill();
  g.fillStyle = "#cfc4a4"; g.beginPath(); g.ellipse(2750, 1900, 330, 245, 0, 0, 6.29); g.fill();
  g.strokeStyle = "rgba(120,105,80,.45)"; g.lineWidth = 4;
  for (let r = 60; r < 320; r += 52) { g.beginPath(); g.ellipse(2750, 1900, r, r * 0.74, 0, 0, 6.29); g.stroke(); }
  return c;
}
