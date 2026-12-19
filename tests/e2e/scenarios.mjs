// Spielszenarien für den Regressionstest. Jedes Szenario spielt einen typischen Ablauf
// durch und hält Zwischenstände als Fingerabdruck (fp) und als Screenshot fest.
// Alle Szenarien laufen gegen die Test-Schnittstelle window.__cubo.

const api = (page, name, ...args) => page.evaluate(([n, a]) => window.__cubo[n](...a), [name, args]);
const frames = (page, n) => page.evaluate((k) => window.__cubo.frames(k), n);
const click = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error('fehlt: ' + s); e.click(); }, sel);
async function place(page, id, cells) { await api(page, 'sel', id); for (const [i, j] of cells) await api(page, 'tap', i, j); }
async function cam(page, i, j, d, yaw) { const c = await api(page, 'center', i, j); await api(page, 'setCam', c.x, c.z, d, yaw); }
async function hold(page, key, n) { await page.keyboard.down(key); await frames(page, n); await page.keyboard.up(key); }
const line = (i0, i1, j) => Array.from({ length: i1 - i0 + 1 }, (_, k) => [i0 + k, j]);
const col = (i, j0, j1) => Array.from({ length: j1 - j0 + 1 }, (_, k) => [i, j0 + k]);
const rect = (i0, i1, j0, j1) => { const r = []; for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) r.push([i, j]); return r; };

export const scenarios = {
  async start({ page, snap }) {
    await frames(page, 90);
    await snap('beispielstadt');
    await frames(page, 600);
    await snap('nach-10s');
  },

  async bauen({ page, snap }) {
    await api(page, 'emptyWorld');
    await api(page, 'give', 0, 200); // Häuser kosten Holz
    await place(page, 'strasse', [...line(2, 17, 5), ...col(9, 0, 19)]);
    await place(page, 'haus', [[3, 4], [5, 6]]);
    await place(page, 'villa', [[7, 4]]);
    await place(page, 'hochhaus', [[11, 6]]);
    await place(page, 'feuerwache', [[13, 4]]);
    await place(page, 'garage', [[15, 6]]);
    await place(page, 'laterne', [[4, 6], [12, 4]]);
    await place(page, 'baum', [[1, 1], [2, 2]]);
    await place(page, 'tanne', [[3, 1]]);
    await place(page, 'blumen', [[4, 1]]);
    await place(page, 'berg', [[17, 17]]);
    await place(page, 'lagerfeuer', [[6, 2]]);
    await place(page, 'lambo', [[2, 5]]);
    await place(page, 'bus', [[16, 5]]);
    await place(page, 'hund', [[6, 8]]);
    await place(page, 'kuh', [[3, 9]]);
    await place(page, 'wasser', rect(12, 15, 12, 15));
    await place(page, 'fx_karpfen', [[13, 13]]);
    await place(page, 'aquarium', [[5, 15]]);
    await place(page, 'radierer', [[2, 2]]);
    await frames(page, 30);
    await cam(page, 9, 9, 70);
    await frames(page, 60);
    await snap('gebaut');
    await place(page, 'groesser', [[0, 0]]);
    await frames(page, 30);
    await snap('groesser');
  },

  async laufen({ page, snap }) {
    await cam(page, 7, 7, 40);
    await api(page, 'startWalk');
    await frames(page, 20);
    await snap('start');
    await hold(page, 'w', 90);
    await hold(page, 'a', 30);
    await hold(page, 'w', 60);
    await snap('gelaufen');
  },

  async fahren({ page, snap }) {
    await api(page, 'emptyWorld');
    await place(page, 'strasse', [...line(1, 18, 9), ...col(9, 1, 18)]);
    await place(page, 'ferrari', [[3, 9]]);
    await frames(page, 10);
    await api(page, 'enterCar', 'ferrari');
    await frames(page, 20);
    await snap('eingestiegen');
    await hold(page, 'w', 120);
    await hold(page, 'd', 25);
    await hold(page, 'w', 60);
    await snap('gefahren');
    await api(page, 'exitCar');
    await frames(page, 20);
    await snap('ausgestiegen');
  },

  async zug({ page, snap }) {
    await frames(page, 30);
    await place(page, 'zug', [[7, 1]]);
    await frames(page, 30);
    await cam(page, 10, 2, 45);
    await snap('zug-steht');
    await frames(page, 900);
    await snap('nach-15s');
    await api(page, 'rideFirstTrain');
    await frames(page, 400);
    await snap('mitfahren');
  },

  async werkstatt({ page, snap }) {
    await api(page, 'emptyWorld');
    await place(page, 'strasse', line(2, 17, 11));
    await place(page, 'eigen', [[9, 10]]);
    await api(page, 'openEditor', 9, 10);
    await frames(page, 10);
    for (const [x, y] of [[590, 420], [590, 380], [640, 420], [540, 420], [590, 340]]) { await api(page, 'editTap', x, y); await frames(page, 2); }
    await frames(page, 10);
    await snap('in-der-werkstatt');
    await api(page, 'closeEditor');
    await frames(page, 30);
    await cam(page, 9, 10, 26);
    await frames(page, 30);
    await snap('haus-in-der-welt');
  },

  async reise({ page, snap }) {
    await api(page, 'emptyWorld');
    await place(page, 'schiene', line(2, 12, 10));
    await place(page, 'bahnhof', [[4, 10]]);
    await place(page, 'tunnel', [[13, 10]]);
    await place(page, 'zug', [[6, 10]]);
    await frames(page, 30);
    await api(page, 'rideFirstTrain');
    for (let k = 0; k < 80; k++) {
      if ((await page.evaluate(() => window.__cubo.fp().ui.travel))) break;
      await frames(page, 15);
    }
    await snap('am-tunnel');
    await click(page, '#tvNewEmpty');
    await frames(page, 120);
    await snap('neue-welt');
  },

  async inseln({ page, snap }) {
    await api(page, 'islandWorld');
    await frames(page, 60);
    await snap('inselwelt');
    await api(page, 'emptyWorld');
    await place(page, 'meer', rect(0, 19, 0, 19));
    await place(page, 'insel', [...rect(6, 9, 7, 10), [10, 9], [11, 9], [12, 10]]);
    await cam(page, 9, 9, 40);
    await frames(page, 30);
    await snap('mit-pinsel-gemalt');
  },

  // Spielprinzip: Auftrag holen und abholen, Holz fällen, Fische verkaufen, Motorboot kaufen, Haus mit Holz bauen
  async auftraege({ page, snap }) {
    await frames(page, 30);
    await snap('start');
    await place(page, 'hand', [[5, 5]]);
    await frames(page, 5);
    await snap('auftragshaus');
    await click(page, '#plBody button.oc:nth-child(2)');
    await frames(page, 5);
    await snap('holz-angenommen');
    await api(page, 'openPlace', 'auftraege');
    await click(page, '#plBody .mb.go');
    await frames(page, 5);
    await snap('abgeholt');
    await click(page, '#plClose');
    await api(page, 'startWalk');
    const t = await api(page, 'center', 6, 7);
    await api(page, 'setPl', t.x + 2.4, t.z, Math.PI / 2);
    await frames(page, 5);
    await click(page, '#btnChop');
    await frames(page, 10);
    await snap('gefaellt');
    await api(page, 'give', 0, 0, ['makrele', 'makrele', 'thunfisch']);
    const m = await api(page, 'center', 9, 15);
    await api(page, 'setPl', m.x, m.z + 3.5, 0);
    await frames(page, 5);
    await click(page, '#btnPlace');
    await click(page, '#plBody .mb.go');
    await frames(page, 5);
    await snap('verkauft');
    await click(page, '#plClose');
    await api(page, 'setMode', 'build');
    await api(page, 'give', 20);
    await api(page, 'openPlace', 'kaufen', 'motorboot');
    await click(page, '#plBody .mb.go');
    await frames(page, 5);
    await snap('motorboot-gekauft');
    await place(page, 'haus', [[17, 12]]);
    await frames(page, 20);
    await snap('haus-mit-holz');
  },

  async faehre({ page, snap }) {
    await place(page, 'faehre', [[10, 18]]);
    await frames(page, 60);
    await cam(page, 10, 17, 50);
    await snap('faehre');
    await frames(page, 1200);
    await snap('nach-20s');
  },

  async angeln({ page, snap }) {
    await place(page, 'boot', [[6, 18]]);
    await place(page, 'fx_thunfisch', [[6, 19], [5, 19]]);
    await frames(page, 30);
    await api(page, 'enterCar', 'boot');
    await frames(page, 30);
    await snap('im-boot');
    await click(page, '#btnFish');
    await frames(page, 100);
    await snap('angel-draussen');
    // Warten, bis ein Fisch beißt (zufällig, spätestens nach einigen Sekunden), dann einholen
    for (let k = 0; k < 60; k++) {
      if ((await page.evaluate(() => window.__cubo.fp().fishing)) === 'bite') break;
      await frames(page, 10);
    }
    await click(page, '#btnFish');
    await frames(page, 300);
    await snap('nach-einholen');
  },

  async netz({ page, snap }) {
    await place(page, 'boot', [[6, 18]]);
    await place(page, 'fx_karpfen', [[6, 19], [5, 19]]);
    await frames(page, 30);
    await api(page, 'enterCar', 'boot');
    await frames(page, 30);
    await click(page, '#btnNet');
    await frames(page, 60);
    await snap('netz-draussen');
    await frames(page, 300);
    await snap('netz-eingeholt');
    await click(page, '#btnNet');
    await frames(page, 30);
    await snap('netz-trocknet');
  },

  async uboot({ page, snap }) {
    await place(page, 'uboot', [[4, 18]]);
    await place(page, 'fx_hai', [[4, 19]]);
    await frames(page, 30);
    await api(page, 'enterCar', 'uboot');
    await frames(page, 30);
    await click(page, '#btnDive');
    await frames(page, 180);
    await snap('unter-wasser');
    await hold(page, 'w', 90);
    await snap('getaucht');
    await click(page, '#btnDive');
    await frames(page, 180);
    await snap('aufgetaucht');
  },

  async aquarium({ page, snap }) {
    await api(page, 'emptyWorld');
    await api(page, 'give', 0, 50); // Aquarium kostet Holz
    await api(page, 'setCatch', { barsch: 4, hecht: 2, karpfen: 3, wels: 1, stoer: 2, thunfisch: 5, hai: 2, makrele: 3, marlin: 1, mondfisch: 1 });
    await place(page, 'strasse', line(2, 17, 13));
    await place(page, 'aquarium', [[9, 9]]);
    await frames(page, 30);
    await cam(page, 9, 9, 30);
    await frames(page, 30);
    await snap('aussen');
    await api(page, 'startWalk');
    await frames(page, 30);
    await snap('vor-der-tuer');
    const c = await api(page, 'center', 9, 9);
    await api(page, 'setPl', c.x, c.z + 4.2, 0);
    await frames(page, 120);
    await snap('drinnen');
    await page.waitForTimeout(5200);
    await frames(page, 5);
    await snap('drinnen-knopf');
    await api(page, 'setMode', 'build');
    await place(page, 'radierer', [[10, 10]]);
    await frames(page, 10);
    await snap('abgebaut');
  },

  async wale({ page, snap }) {
    await api(page, 'emptyWorld');
    await place(page, 'meer', rect(0, 19, 0, 11));
    await frames(page, 1500);
    await cam(page, 9, 5, 80);
    await snap('meer-mit-walen');
  },

  async nacht({ page, snap }) {
    await click(page, '#btnTime');
    await frames(page, 400);
    await cam(page, 9, 9, 55);
    await frames(page, 20);
    await snap('nacht');
  },

  async welten({ page, snap }) {
    await click(page, '#btnMenu');
    await page.waitForTimeout(300);
    await click(page, '#mSaveNew');
    await page.waitForTimeout(600);
    await click(page, '#mEmpty');
    await page.waitForTimeout(600);
    await place(page, 'haus', [[5, 5]]);
    await click(page, '#btnMenu');
    await page.waitForTimeout(300);
    await click(page, '#mSaveNew');
    await page.waitForTimeout(600);
    await api(page, 'setCatch', { hai: 2, marlin: 1 });
    await click(page, '#mExportAll');
    await page.waitForFunction(() => document.querySelector('#codeTxt').value.length > 20, null, { polling: 100 });
    const code = await page.evaluate(() => document.querySelector('#codeTxt').value);
    await snap('menue');
    // Code in leeren Speicher einfügen
    await page.evaluate(() => { localStorage.clear(); });
    await click(page, '#mImport');
    await page.evaluate((c) => { document.querySelector('#codeTxt').value = c; document.querySelector('#codeGo').click(); }, code);
    await page.waitForTimeout(1500);
    await frames(page, 5);
    await snap('importiert', { worlds: await page.evaluate(() => JSON.parse(localStorage.getItem('kunos-welten') || '[]').map((w) => w.name)) });
  },
  // Hochhaus: durch die Tür, alle Treppen hoch bis aufs Dach, dann oben abreißen
  async hochhaus({ page, snap }) {
    await api(page, 'emptyWorld');
    await api(page, 'give', 0, 50);
    await place(page, 'hochhaus', [[9, 9]]);
    await frames(page, 10);
    await api(page, 'startWalk');
    const c = await api(page, 'center', 9, 9);
    await api(page, 'setPl', c.x, c.z + 1.2, 0);
    await frames(page, 5);
    const y = () => page.evaluate(() => window.__cubo.fp().plY || 0);
    // Lauf 1 an der linken Wand nach hinten, oben nach rechts in die Mitte
    await hold(page, 'a', 20);
    await hold(page, 'w', 45);
    await hold(page, 'd', 12);
    await api(page, 'look', Math.PI, -0.35);
    await frames(page, 10);
    await snap('erster-stock');
    if (Math.abs((await y()) - 3) > 0.05) throw new Error('nicht im ersten Stock: ' + (await y()));
    await api(page, 'look', 0, -0.05);
    // Lauf 2 rechts nach vorn, Lauf 3 links nach hinten, Lauf 4 rechts nach vorn aufs Dach
    await hold(page, 'd', 20);
    await hold(page, 's', 45);
    await hold(page, 'a', 35);
    await hold(page, 'w', 45);
    await hold(page, 'd', 35);
    await hold(page, 's', 45);
    await hold(page, 'a', 12);
    await api(page, 'look', Math.PI * 0.75, -0.25);
    await frames(page, 10);
    await snap('dach');
    const fp = await page.evaluate(() => window.__cubo.fp());
    const top = fp.plY || 0;
    if (top < 11.5 || top > 12.5) throw new Error('nicht auf dem Dach: ' + top);
    if (Math.abs(fp.pl[0] - c.x) > 2 || Math.abs(fp.pl[1] - c.z) > 2) throw new Error('nicht im Hochhaus: ' + fp.pl);
    // Abreißen, während die Figur oben steht: sie landet auf dem Boden
    await place(page, 'radierer', [[9, 9]]);
    await frames(page, 10);
    await snap('abgerissen');
    if ((await y()) !== 0) throw new Error('nach dem Abriss nicht am Boden: ' + (await y()));
  },
  // Essen im Haus: am Tisch erscheint der Knopf, mit Fisch im Eimer kommt ein Fisch auf den Teller, ohne Fisch Brot
  async essen({ page, snap }) {
    await api(page, 'emptyWorld');
    await api(page, 'give', 0, 50, ['barsch', 'hecht', 'hecht']);
    await place(page, 'haus', [[9, 9]]);
    await frames(page, 10);
    await api(page, 'startWalk');
    const c = await api(page, 'center', 9, 9);
    const eat = () => page.evaluate(() => ({ vis: !document.querySelector('#btnEat').hidden, fish: Object.values(window.__cubo.fp().rucksack.eimer).reduce((a, b) => a + b, 0) }));
    await api(page, 'setPl', c.x, c.z + 1.2, 0);
    await frames(page, 5);
    if ((await eat()).vis) throw new Error('Essen schon an der Tür sichtbar');
    // Draußen an der rechten und hinteren Wand: kein Essen
    for (const [dx, dz] of [[2.0, -0.55], [0.72, -2.0]]) {
      await api(page, 'setPl', c.x + dx, c.z + dz, 0);
      await frames(page, 5);
      if ((await eat()).vis) throw new Error('Essen draußen an der Wand sichtbar: ' + dx + ' ' + dz);
    }
    await api(page, 'setPl', c.x - 0.1, c.z - 0.55, 0);
    await api(page, 'look', -Math.PI / 2, -0.5);
    await frames(page, 5);
    if (!(await eat()).vis) throw new Error('Essen am Tisch nicht sichtbar');
    await click(page, '#btnEat');
    await frames(page, 30);
    await snap('fisch-auf-teller');
    if ((await eat()).fish !== 2) throw new Error('Eimer nicht um 1 kleiner: ' + (await eat()).fish);
    if ((await eat()).vis) throw new Error('Essen sichtbar, obwohl der Teller steht');
    await frames(page, 300);
    if (!(await eat()).vis) throw new Error('Essen nach dem Teller nicht wieder da');
    // Leerer Eimer: Brot, nichts wird abgezogen
    const r = await api(page, 'rucksack');
    await api(page, 'rucksack', { ...r, eimer: {} });
    await click(page, '#btnEat');
    await frames(page, 30);
    await snap('brot-auf-teller');
    if ((await eat()).fish !== 0) throw new Error('Eimer nicht leer');
  },
};
