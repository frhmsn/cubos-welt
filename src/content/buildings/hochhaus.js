// Hochhaus: Erdgeschoss, darüber STOCK Stockwerke und ein Dach. Treppen führen bis ganz nach oben.
// Ein Feld ist 4x4 Einheiten, Mitte bei 0, Tür nach +z.
// Treppenläufe abwechselnd: linke Wand von vorn nach hinten, rechte Wand von hinten nach vorn.
// Über jedem Lauf hat der Boden, auf dem er ankommt, ein Loch (sonst stößt man sich den Kopf).

const STOCK = 3; // Stockwerke über dem Erdgeschoss (ein Stockwerk mehr oder weniger: nur diese Zahl)
const H = 3; // Höhe eines Stockwerks
const TOP = (STOCK + 1) * H; // Dach
const W = 3.4, T = .16, IN = W / 2 - T; // Außenmaß, Wanddicke, Innenkante der Wand
const S = .85, E = IN - S; // Breite des Treppenstreifens, seine Innenkante
const OPEN = 1.24; // so lang ist das Geländer am Ende des Laufs offen (dort kommt man an)
const DOOR = .6; // halbe Breite der Türlücke

/** Lauf k (1 bis STOCK+1) geht von (k-1)*H nach k*H. Ungerade: links, nach hinten (-z). Gerade: rechts, nach vorn. */
const flight = (k) => {
  const left = k % 2 === 1;
  return { k, left, x0: left ? -IN : E, x1: left ? -E : IN, ya: (k - 1) * H, yb: k * H };
};

/** Begehbare Flächen und höhenbegrenzte Wände (rein rechnerisch, für Spiel und Test). */
function plan() {
  const floors = [], walls = [];
  for (let k = 1; k <= STOCK + 1; k++) {
    const f = flight(k), y = k * H;
    // Treppenlauf als Rampe: y0 gilt bei z0 (hinten), y1 bei z1 (vorn)
    floors.push({ x0: f.x0, x1: f.x1, z0: -IN, z1: IN, y0: f.left ? f.yb : f.ya, y1: f.left ? f.ya : f.yb, ax: 'z' });
    // Boden auf Höhe y ohne den Streifen des ankommenden Laufs
    floors.push({ x0: f.left ? -E : -IN, x1: f.left ? IN : E, z0: -IN, z1: IN, y });
    // Geländer an der Lochkante, am Ende des Laufs offen
    const gx0 = f.left ? -E : E - .06, gz0 = f.left ? -IN + OPEN : -IN, gz1 = f.left ? IN : IN - OPEN;
    walls.push(['b', gx0, gx0 + .06, gz0, gz1, y, y + 1]);
  }
  // Oben kein Weg durch die Türlücke nach draußen
  walls.push(['b', -DOOR, DOOR, IN, W / 2, 2.8, TOP + 2]);
  // Lüftungskasten auf dem Dach
  walls.push(['b', -1.2, -.2, -1, -.2, TOP - .5, TOP + 1]);
  return { floors, walls };
}

export default {
  id: 'hochhaus',
  label: 'Hochhaus',
  category: 'haus', // Inventar-Kategorie
  holz: 12, // kostet so viel Holz (Rucksack); beim Abreißen kommt es zurück
  house: true, // begehbar
  plan,
  // Rückgabe: { g, cols, floors, lights }
  model(seed, o, { M, BX, box, mesh, bulbMat, facadeMat, winMat, shell, plant }) {
    const g = new THREE.Group(), cols = [], { floors, walls } = plan();
    shell(g, cols, { w: W, d: W, wall: '#7E8B96', winW: 1, winH: 1.2, doorW: DOOR * 2, floor: '#D9D4CC', ceil: false });
    cols.push(...walls);
    // Außenwände der Stockwerke: außen Fassade, innen helle Wand
    const inner = M('#EEE9E0'), edge = M('#B7C1CA'), wh = TOP - 2.8, wy = 2.8 + wh / 2;
    const wall = (w, d, x, z, mats) => { const m = new THREE.Mesh(BX(w, wh, d), mats); m.position.set(x, wy, z); m.castShadow = true; m.receiveShadow = true; g.add(m); };
    wall(W, T, 0, -W / 2 + T / 2, [edge, edge, inner, inner, inner, facadeMat]);
    wall(W, T, 0, W / 2 - T / 2, [edge, edge, inner, inner, facadeMat, inner]);
    wall(T, W - 2 * T, -W / 2 + T / 2, 0, [inner, facadeMat, inner, inner, inner, inner]);
    wall(T, W - 2 * T, W / 2 - T / 2, 0, [facadeMat, inner, inner, inner, inner, inner]);
    // Brüstung ums Dach
    const par = '#8D969E';
    box(g, par, W, .9, T, 0, TOP + .45, -W / 2 + T / 2); box(g, par, W, .9, T, 0, TOP + .45, W / 2 - T / 2);
    box(g, par, T, .9, W - 2 * T, -W / 2 + T / 2, TOP + .45, 0); box(g, par, T, .9, W - 2 * T, W / 2 - T / 2, TOP + .45, 0);
    // Böden (oben Bodenfarbe, unten Decke), beim Dach oben grau
    for (const f of floors) {
      if (f.y === undefined) continue;
      const w = f.x1 - f.x0, cx = (f.x0 + f.x1) / 2, d = f.z1 - f.z0;
      box(g, '#FBF7EE', w, .16, d, cx, f.y - .12, 0, false);
      box(g, f.y === TOP ? '#6B747C' : '#D9D4CC', w, .04, d, cx, f.y - .02, 0, false);
    }
    const steel = '#5A6168', stone = '#C9CED3', L = Math.hypot(2 * IN, H), ang = Math.atan2(H, 2 * IN);
    for (let k = 1; k <= STOCK + 1; k++) {
      const f = flight(k), cx = (f.x0 + f.x1) / 2, dir = f.left ? -1 : 1, n = 10, dz = 2 * IN / n, ry = f.left ? ang : -ang;
      // Stufen und darunter eine schräge Platte
      for (let i = 0; i < n; i++) box(g, stone, S, H / n, dz, cx, f.ya + (i + .5) * H / n, -dir * IN + dir * (i + .5) * dz);
      mesh(BX(S, .12, L), stone, cx, f.ya + H / 2 - .06 / Math.cos(ang), 0, g).rotation.x = ry;
      // Handlauf an der offenen Seite
      const hx = f.left ? -E + .03 : E - .03;
      mesh(BX(.05, .05, L), steel, hx, f.ya + H / 2 + .9, 0, g).rotation.x = ry;
      for (const t of [.15, .5, .85]) box(g, steel, .04, .9, .04, hx, f.ya + t * H + .45, -dir * IN + dir * t * 2 * IN);
      // Geländer am Loch im Boden darüber
      const y = k * H, gz0 = f.left ? -IN + OPEN : -IN, gz1 = f.left ? IN : IN - OPEN, gx = f.left ? -E + .03 : E - .03;
      box(g, steel, .05, .05, gz1 - gz0, gx, y + .95, (gz0 + gz1) / 2);
      for (let z = gz0 + .02; z <= gz1; z += .5) box(g, steel, .04, .95, .04, gx, y + .475, z);
      if (k > STOCK) continue;
      // Lampe an der Decke, Fenster vorn und hinten, eine Pflanze dort, wo kein Weg ist
      mesh(BX(.3, .07, .3), bulbMat, 0, y + H - .28, 0, g, false);
      for (const z of [-IN + .02, IN - .02]) mesh(BX(1, 1.2, .03), winMat, 0, y + 1.5, z, g, false);
      const pg = new THREE.Group(); pg.position.y = y; plant(pg, 0, f.left ? 1.25 : -1.25, 1); g.add(pg);
    }
    // Erdgeschoss: Sofa, Bild an der Wand und Pflanze außerhalb des Treppenstreifens
    box(g, '#E5E7EA', 1.7, .08, .7, 0, 2.3, 1.98);
    box(g, '#C9A06A', 1.4, .95, .45, .5, .48, -.6); box(g, '#B8BEC4', .9, 2, .05, .8, 1, -1.52);
    plant(g, 1.25, 1.25, 1);
    // Dach: Antenne in der Ecke, Lüftungskasten
    box(g, steel, .1, 1.8, .1, -1.45, TOP + .9, -1.45); box(g, par, 1, .5, .8, -.7, TOP + .25, -.6);
    const lights = [];
    for (let k = 0; k <= STOCK; k++) lights.push([0, k * H + 2.5, 0, 0xffd9a0, 1.1, 6.5]);
    return { g, cols, floors, lights };
  },
};
