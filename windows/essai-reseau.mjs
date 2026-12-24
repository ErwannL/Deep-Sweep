// Partie sur plusieurs PC, en vrai, sur un seul PC : le jeu qui héberge, un ami dans une autre fenêtre du jeu, un autre dans un navigateur, reliés par l'adresse du réseau.
// node essai-reseau.mjs "<Deep Sweep.exe>" ["<chrome.exe ou msedge.exe>"] : profils à part et temporaires, le jeu installé et sa progression ne sont pas touchés. Le pare-feu, lui, demande un vrai deuxième PC.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [JEU, NAVIGATEUR] = process.argv.slice(2), LINUX = process.platform === 'linux', T = mkdtempSync(join(tmpdir(), 'deep-sweep-reseau-')), dire = t => console.log('ok  ' + t), attendre = ms => new Promise(r => setTimeout(r, ms)), ouverts = []; let rates = 0;
const GL = LINUX ? ['--no-sandbox', '--no-proxy-server', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : [];

/** Lance un programme et parle à sa page, dont l'adresse commence par « debut ». */
async function ouvrir(exe, args, port, nom, debut) {
  const profil = join(T, nom); mkdirSync(profil); writeFileSync(join(profil, 'fenetre.json'), '{"plein":false}');
  const p = spawn(exe, [`--user-data-dir=${profil}`, `--remote-debugging-port=${port}`, ...GL, ...args], { stdio: 'ignore' }), fin = new Promise(r => p.on('exit', r)); ouverts.push(p);
  for (let i = 0; i < 150; i++) {
    const t = await fetch(`http://127.0.0.1:${port}/json`).then(r => r.json()).then(l => l.find(t => t.type === 'page' && t.url.startsWith(debut))).catch(() => null); if (!t) { await attendre(200); continue; }
    const ws = new WebSocket(t.webSocketDebuggerUrl), att = new Map(); let n = 0; await new Promise((ok, non) => { ws.onopen = ok; ws.onerror = non; }); ws.onmessage = e => { const m = JSON.parse(e.data); att.get(m.id)?.(m); }; ws.onclose = () => att.forEach(ok => ok({ result: { result: {} } }));
    const envoyer = (method, params = {}) => new Promise(ok => { att.set(++n, ok); ws.send(JSON.stringify({ id: n, method, params })); });
    const dans = async expression => { const r = (await envoyer('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result; if (r.exceptionDetails) throw new Error(`${nom} : ${r.exceptionDetails.exception?.description || r.exceptionDetails.text}`); return r.result.value; };
    const jusqua = async t => { for (let i = 0; i < 150; i++) { if (await dans(t)) return; await attendre(100); } assert.fail(`${nom} : ${t} ; ${await dans('$("tip").textContent + " " + G.mode + " " + JSON.stringify(joined)')}`); };
    const w = { nom, p, fin, profil, envoyer, dans, jusqua, touche: (type, key, code, vk) => envoyer('Input.dispatchKeyEvent', { type, key, code, windowsVirtualKeyCode: vk }) }; await jusqua('!!window.__ds'); await dans('window.__err = []; addEventListener("error", e => __err.push(e.message)); addEventListener("unhandledrejection", e => __err.push(String(e.reason))); 1'); if (LINUX) await dans('G.opts.quality = false; G.opts.manual = true; applyOpts(); renderer.render = () => {}; 1'); return w;
  }
  throw new Error(nom + ' ne s\'ouvre pas');
}
/** Place une fenêtre ([x, y, l, h]) ou la réduit (null). */
function fenetre(w, r) {
  if (LINUX) return; const C = 'Add-Type -Name F -Namespace D -MemberDefinition \'[DllImport("user32.dll")] public static extern bool ShowWindow(System.IntPtr h, int n); [DllImport("user32.dll")] public static extern bool MoveWindow(System.IntPtr h, int x, int y, int l, int k, bool b);\'; ';
  execFileSync('powershell', ['-NoProfile', '-Command', `${C}$h = (Get-Process -Id ${w.p.pid}).MainWindowHandle; ${r ? `[D.F]::ShowWindow($h, 9); [D.F]::MoveWindow($h, ${r.join(', ')}, $true)` : '[D.F]::ShowWindow($h, 6)'}`], { stdio: 'ignore' });
}
/** Images par seconde, et la plus longue attente entre deux images. */
const fluidite = w => w.dans('new Promise(ok => { const l = [], t0 = performance.now(); let a = t0; const f = () => { const n = performance.now(); l.push(n - a); a = n; if (l.length < 240 && n - t0 < 5000) requestAnimationFrame(f); else { l.shift(); ok(`${Math.round(1000 * l.length / l.reduce((x, y) => x + y))} images/s, pire image ${Math.round(Math.max(...l))} ms`); } }; requestAnimationFrame(f); })');
/** Images de la partie reçues de l'hôte en trois secondes. */
const recues = async w => { await w.dans('if (!window.__h) { window.__h = Net.hear; window.__m = 0; Net.hear = function (t) { if (t.startsWith("{\\"t\\":\\"s\\"")) __m++; return __h.call(this, t); }; } __m = 0; 1'); await attendre(3000); return Math.round(await w.dans('__m') / 3); };
/** Délai entre la touche et le plongeur qui bouge à l'écran du joueur. */
const delai = (w, idx) => w.dans(`(async () => { const p = players.find(p => p.idx === ${idx}), l = [], w = ms => new Promise(r => setTimeout(r, ms)), fr = () => new Promise(requestAnimationFrame); for (let i = 0; i < 12; i++) { const k = i % 2 ? 'KeyA' : 'KeyD', s = i % 2 ? -1 : 1; await w(600 + Math.random() * 40); const x0 = p.pos.x, t0 = performance.now(); keys[k] = true; while ((p.pos.x - x0) * s < .02 && performance.now() - t0 < 1000) await fr(); l.push(Math.round(performance.now() - t0)); await w(150); keys[k] = false; } l.sort((a, b) => a - b); return \`médiane \${l[6]} ms (\${l[0]} à \${l[11]})\`; })()`);

try {
  const APP = JEU.endsWith('.exe') ? [] : [import.meta.dirname], h = await ouvrir(JEU, APP, 9461, 'hote', 'jeu://'), a = await ouvrir(JEU, APP, 9462, 'ami', 'jeu://'); fenetre(h, [0, 0, 960, 600]); fenetre(a, [960, 0, 960, 600]);
  await h.dans('UI.join({ kind: "kb", i: 0 }); UI.rename(joined[0], "Zoé"); Net.panel(); document.querySelector("[data-a=net-host]").click(); 1'); await h.jusqua('Net.role === "host"'); const ou = await h.dans('$("salle").innerText.match(/http:\\/\\/([\\d.:]+)/)[1]'); dire(`héberger : adresse affichée ${ou}, autres ${JSON.stringify(await h.dans('Net.where.slice(1)'))}`);
  await a.dans(`Net.panel(); $("net-ad").value = "${ou}"; document.querySelector("[data-a=net-join]").click(); 1`); await a.jusqua('Net.role === "guest" && joined.length === 2'); await a.dans('UI.rename(joined[1], "Max"); 1'); await h.jusqua('joined[1].name === "Max"'); dire('un ami rejoint avec le jeu Windows');
  let e = null; if (NAVIGATEUR) { e = await ouvrir(NAVIGATEUR, ['--no-first-run', '--no-default-browser-check', '--window-position=480,440', '--window-size=960,600', `http://${ou}/`], 9463, 'navigateur', `http://${ou}/`); await e.jusqua('Net.role === "guest" && joined.length === 3'); await e.dans('UI.rename(joined[2], "Lou"); 1'); await h.jusqua('joined[2].name === "Lou"'); dire('un autre rejoint avec son navigateur : ' + await e.dans('navigator.userAgent.match(/(Edg|Chrome|Firefox)\\/[\\d.]+/g).pop()')); }
  const amis = e ? [a, e] : [a]; await h.dans('UI.dive(0); Events.t = 1e9; 1'); for (const w of amis) await w.jusqua(`G.mode === "play" && players.length === ${amis.length + 1} && Net.live`); dire(`plongée à ${amis.length + 1}`);
  for (const [i, w] of amis.entries()) { const z = await h.dans(`players[${i + 1}].pos.z`); await w.touche('rawKeyDown', 'w', 'KeyW', 87); await h.jusqua(`players[${i + 1}].pos.z < ${z} - 2`); await w.touche('keyUp', 'w', 'KeyW', 87); } dire('chacun nage avec ses touches, l\'hôte le voit');
  for (const w of [h, ...amis]) console.log(`    ${w.nom} : ${await fluidite(w)}`); for (const [i, w] of amis.entries()) console.log(`    ${w.nom} : ${await recues(w)} états reçus par seconde, touche → mouvement ${await delai(w, i + 1)}`); console.log(`    hote : touche → mouvement ${await delai(h, 0)}`);
  for (const w of [h, ...amis]) { const s = (await w.envoyer('Page.captureScreenshot', { format: 'jpeg', quality: 85 })).result.data; if (s) writeFileSync(join(tmpdir(), `deep-sweep-${w.nom}.jpg`), Buffer.from(s, 'base64')); } dire(`captures : ${join(tmpdir(), 'deep-sweep-*.jpg')}`);
  // L'hôte passe sur une autre fenêtre : la partie des amis doit continuer.
  {
    await h.dans('window.__c = [0, 0]; { const f = () => { __c[0]++; requestAnimationFrame(f); }; f(); setInterval(() => __c[1]++, 15); } 1'); const avant = await recues(a), t0 = await a.dans('G.time'); fenetre(h, null); await attendre(1000); await h.dans('__c = [0, 0]; 1'); const n = await recues(a), etat = await h.dans('`page « ${document.visibilityState} », ${G.mode}, ${Math.round(__c[0] / 3)} images et ${Math.round(__c[1] / 3)} battements par seconde`'), temps = await a.dans('G.time') - t0, dit = `${n} états par seconde au lieu de ${avant}, ${temps.toFixed(1)} s jouées ; chez l'hôte, ${etat}`;
    await a.touche('rawKeyDown', 's', 'KeyS', 83); const z = await h.dans('players[1].pos.z'); await attendre(800); const nage = await h.dans('players[1].pos.z') - z; await a.touche('keyUp', 's', 'KeyS', 83); fenetre(h, [0, 0, 960, 600]); await attendre(500); if (n < avant / 2 || temps < 3.5 || nage < 1) { rates++; console.log(`ÉCHEC fenêtre de l'hôte réduite : ${dit}, nage ${nage.toFixed(1)} m`); } else dire(`fenêtre de l'hôte réduite${LINUX ? ' (non réduite sous Linux)' : ''} : ${dit}`);
  }
  const memes = 'JSON.stringify([G.credits, G.cleared, G.total, items.filter(i => i.state === "gone").length, players.map(p => p.idx)])'; await h.dans('UI.pause(); 1'); for (const w of amis) { await w.jusqua('Net.halted'); await attendre(300); assert.equal(await w.dans(memes), await h.dans(memes)); } dire('pause : même partie sur tous les écrans'); await h.dans('UI.close(); 1');
  a.p.kill('SIGKILL'); await a.fin; await h.jusqua(`players.length === ${amis.length}`); dire('le jeu d\'un ami coupé net : son plongeur part, la partie continue');
  h.dans('appli.quitter()').catch(() => {}); assert.equal(await Promise.race([h.fin, attendre(8000).then(() => 'bloqué')]), 0); if (e) { await e.jusqua('Net.role === "" && G.mode === "lobby"'); dire('l\'hôte quitte : l\'ami revient à l\'accueil, « ' + await e.dans('$("tip").textContent') + ' »'); assert.deepEqual(await e.dans('__err'), []); }
  const j = readFileSync(join(h.profil, 'journal.txt'), 'utf8'); console.log(j.trim().replace(/^/gm, '    ')); assert(!/erreur|promesse|arrêtée|page :|impossible/.test(j)); assert.equal(rates, 0, 'un essai a échoué, voir plus haut'); console.log('Tous les essais passent.');
} finally { for (const p of ouverts) if (p.exitCode === null && p.signalCode === null) { if (LINUX) p.kill('SIGKILL'); else try { execFileSync('taskkill', ['/PID', p.pid, '/T', '/F'], { stdio: 'ignore' }); } catch { /* déjà fermé */ } } await attendre(1500); rmSync(T, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }); }
