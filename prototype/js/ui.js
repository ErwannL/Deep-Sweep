// Interface : menus, affichage tête haute, radio, entrées clavier / manette / tactile.
'use strict';

const $ = id => document.getElementById(id);
// ---------- Entrées ----------
const keys = {}; let kbSeen = false, touchIn = { x: 0, z: 0, grab: false, act: false, honk: false };
// Un appui plus court qu'une image compte quand même : son relâchement attend que la boucle l'ait lu.
const Tap = {
  late: new Map(), fresh: new Set(),
  down(o, k) { o[k] = true; this.fresh.add(k); this.late.delete(k); },
  up(o, k) { if (this.fresh.has(k)) this.late.set(k, o); else o[k] = false; },
  endFrame() { this.late.forEach((o, k) => { o[k] = false; }); this.late.clear(); this.fresh.clear(); },
};
addEventListener('keydown', e => { if (e.target.tagName === 'INPUT') return; kbSeen = true; if (!e.repeat || !keys[e.code]) Tap.down(keys, e.code); if (/^(Arrow|Space|Slash|Tab)/.test(e.code) || (G.mode === 'play' && (e.code === 'Enter' || (e.ctrlKey && KEYS.has(e.code))))) e.preventDefault(); Sound.init(); if (!e.repeat) UI.key(e.code); });
addEventListener('keyup', e => Tap.up(keys, e.code)); const away = () => { for (const k in keys) keys[k] = false; if (G.mode === 'play' && !window.__dsTest && !Net.goesOn()) UI.pause(); };
addEventListener('blur', away); document.addEventListener('visibilitychange', () => { if (document.hidden) away(); }); renderer.domElement.addEventListener('webglcontextlost', away);
// Au doigt, Safari n'accepte de lancer le son qu'à la fin du toucher.
for (const t of ['pointerdown', 'pointerup', 'click']) addEventListener(t, () => Sound.init());
// « Appeler » du clavier 2 est Ctrl droite : avec les touches du clavier 1, elle ferait Ctrl+S, Ctrl+F… (bloqués plus haut) ou Ctrl+W, qu'on ne peut que faire confirmer.
addEventListener('beforeunload', e => { if (G.mode === 'play' && keys.ControlRight) e.preventDefault(); });
const KB = [
  { up: ['KeyW', 'KeyZ'], down: ['KeyS'], left: ['KeyA', 'KeyQ'], right: ['KeyD'], grab: ['KeyF'], act: ['KeyG'], honk: ['KeyH'], k: ['F', 'G'] },
  { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], grab: ['Enter', 'NumpadEnter'], act: ['ShiftRight', 'Numpad0'], honk: ['ControlRight', 'Slash'], k: ['Entrée', 'Maj droite'] },
];
const KEYS = new Set(KB.flatMap(m => Object.values(m).flat()));
const NONE = { x: 0, z: 0, grab: false, act: false, honk: false }, held = a => a.some(k => keys[k]);
const padsList = () => { try { return [...navigator.getGamepads()].filter(Boolean); } catch (e) { return []; } };
function readInput(s) {
  if (s.kind === 'net') return Net.read(s);
  if (s.kind === 'kb') { const m = KB[s.i]; return { x: held(m.right) - held(m.left), z: held(m.down) - held(m.up), grab: held(m.grab), act: held(m.act), honk: held(m.honk) }; }
  if (s.kind === 'touch') return touchIn;
  const g = padsList().find(p => p.index === s.i); if (!g) return NONE; const b = i => !!(g.buttons[i] && g.buttons[i].pressed);
  let x = g.axes[0] || 0, z = g.axes[1] || 0; if (Math.hypot(x, z) < .22) x = z = 0; if (b(14)) x = -1; if (b(15)) x = 1; if (b(12)) z = -1; if (b(13)) z = 1;
  return { x, z, grab: b(0), act: b(2) || b(1), honk: b(3), start: b(9) };
}
const keyNames = s => s.kind === 'kb' ? KB[s.i].k : s.kind === 'touch' ? ['Attraper', 'Action'] : ['A', 'X'];
const srcName = s => s.kind === 'net' ? s.host ? 'Hôte' : 'En réseau' : s.kind === 'kb' ? `Clavier ${s.i + 1}` : s.kind === 'touch' ? 'Tactile' : `Manette ${s.i + 1}`;
const coarse = () => matchMedia('(pointer:coarse)').matches;
const sources = () => [{ kind: 'kb', i: 0 }, { kind: 'kb', i: 1 }, { kind: 'touch', i: 0 }, ...padsList().map(g => ({ kind: 'gp', i: g.index }))];
const same = (a, b) => a.kind === b.kind && a.i === b.i;
function setupTouch() {
  const st = $('stick'), nub = st.firstChild; let id = null; const mv = e => { const r = st.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / 52, y = (e.clientY - r.top - r.height / 2) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touchIn.x = l < .2 ? 0 : x; touchIn.z = l < .2 ? 0 : y; nub.style.transform = `translate(${x * 38}px,${y * 38}px)`; };
  st.addEventListener('pointerdown', e => { id = e.pointerId; st.setPointerCapture(id); mv(e); }); st.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
  const up = e => { if (e.pointerId === id) { id = null; touchIn.x = touchIn.z = 0; nub.style.transform = ''; } }; st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  for (const [b, k] of [['tGrab', 'grab'], ['tAct', 'act'], ['tHonk', 'honk']]) { const e = $(b); e.addEventListener('pointerdown', ev => { Tap.down(touchIn, k); try { e.setPointerCapture(ev.pointerId); } catch (x) { /* pointeur déjà relâché */ } }); for (const t of ['pointerup', 'pointercancel']) e.addEventListener(t, () => Tap.up(touchIn, k)); }
}

// Plein écran : celui du navigateur, ou celui de la fenêtre dans le jeu Windows (window.appli, voir windows/preload.cjs).
const Plein = window.appli ? { ok: true, get: appli.plein, set: appli.mettrePlein } : {
  ok: !!document.fullscreenEnabled, get: () => !!document.fullscreenElement,
  // Chrome et Edge : Échap reste la touche de pause. Ailleurs, elle quitte aussi le plein écran.
  set: v => { (v ? document.documentElement.requestFullscreen().then(() => navigator.keyboard && navigator.keyboard.lock && navigator.keyboard.lock(['Escape'])) : document.exitFullscreen()).catch(() => { /* refusé par le navigateur */ }); },
};
document.addEventListener('fullscreenchange', () => { if (!Plein.get()) UI.pause(); });
addEventListener('resize', () => { const e = $('o-plein'); if (e) e.checked = Plein.get(); });
// À la manette seule, l'écran s'éteindrait en pleine partie : le système ne compte pas la manette comme une activité.
let veille = null;
function garderAllume(oui) {
  if (oui === !!veille || !navigator.wakeLock) return;
  if (oui) veille = navigator.wakeLock.request('screen').catch(() => null); else { veille.then(v => v && v.release()); veille = null; }
}

const esc = t => t.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const starTxt = n => '★'.repeat(n) + '☆'.repeat(3 - n), mmss = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
const UI = {
  q: [], calm: 0, rT: 0, tT: 0, memo: 50, sel: 0, prev: {}, cache: {},
  set(id, v) { if (this.cache[id] !== v) { this.cache[id] = v; $(id).textContent = v; } },
  toast(t) { const e = $('toast'); e.textContent = t; e.style.opacity = 1; this.tT = 2.6; },
  radio(list, now) { if (now) this.q = []; this.q.push(...list); if (now) this.rT = 0; },

  // ---------- Accueil ----------
  lobby() {
    G.mode = 'lobby'; Sound.music = null; Sound.vacuum(0); this.q = []; this.rT = 0; $('radio').classList.remove('on'); $('panel').hidden = $('hud').hidden = $('touch').hidden = true; $('lobby').hidden = false; document.body.classList.remove('touching');
    Net.tidy(); clearPlayers(); this.pick(this.sel, true);
  },
  pick(i, force) { if (Net.role === 'guest' && !force) return; if (i < 0 || i >= ZONES.length || !Net.open(i) || (i === this.sel && !force)) return; this.sel = i; loadZone(i); this.drawLobby(); },
  drawLobby() {
    const guest = Net.role === 'guest'; $('bDive').disabled = guest; $('bDive').textContent = guest ? 'L’hôte lance' : 'Plonger'; Net.drawBar();
    $('zones').innerHTML = ZONES.map((z, i) => { const u = Net.open(i), s = Save.d.stars[z.id] || 0, b = Save.d.best[z.id]; return `<button class="zone ${i === this.sel ? 'on' : ''}" style="--z:${hex(z.look.clean)}" data-z="${i}" ${u ? '' : 'disabled'}><span>${z.nom}</span><span class="stars">${starTxt(s)}</span><small>${u ? (b ? `Record ${mmss(b)}` : z.sous) : 'Nettoyez la zone précédente'}</small><small class="g">${u ? z.gimmick : ''}</small></button>`; }).join('');
    const f = document.activeElement, fs = f && f.dataset.n !== undefined && joined[+f.dataset.n] ? [f.id, f.selectionStart, f.value] : null;
    $('slots').innerHTML = [0, 1, 2, 3].map(i => joined[i] && joined[i].kind === 'net' ? `<div class="slot on net" style="--c:${hex(COLORS[i])}"><b>${esc(Net.nameOf(joined[i]))}</b><small>${srcName(joined[i])}</small>${guest ? '' : `<button data-s="${i}" title="Retirer ce PC de la partie" aria-label="Retirer le PC de ce joueur">×</button>`}</div>` : joined[i] ? `<div class="slot on" style="--c:${hex(COLORS[i])}"><input id="name-${i}" data-n="${i}" maxlength="12" autocomplete="off" spellcheck="false" placeholder="Votre pseudo" required aria-label="Pseudo du joueur ${i + 1}" value="${esc(joined[i].name || '')}"><small>${srcName(joined[i])}</small><button data-s="${i}" title="Retirer" aria-label="Retirer le joueur ${i + 1}">×</button></div>` : `<button class="slot" data-s="${i}">Place libre</button>`).join(''); if (fs) { const e = $(fs[0]); if (e) { e.value = fs[2]; e.focus(); e.setSelectionRange(fs[1], fs[1]); } }
  },
  join(s) { if (joined.length < 4 && !joined.some(j => same(j, s))) { const n = Save.d.names[s.kind + s.i], name = typeof n === 'string' ? n : ''; if (Net.role === 'guest') return Net.ask({ t: 'join', s: s.kind + s.i, name }); joined.push({ ...s, name }); Sound.honk(joined.length - 1); this.drawLobby(); } },
  leave(s) { if (Net.role === 'guest') return Net.ask({ t: 'leave', s: s.kind + s.i }); if (s.kind === 'net') return Net.kick(s); const i = joined.findIndex(j => same(j, s)); if (i >= 0) { joined.splice(i, 1); this.drawLobby(); } },
  /** true : la plongée commence. */
  dive(i = this.sel) { if (Net.role === 'guest') return false; Net.tidy(); if (document.activeElement) document.activeElement.blur(); if (!joined.length) this.join(coarse() ? { kind: 'touch', i: 0 } : { kind: 'kb', i: 0 }); const no = joined.findIndex(j => !j.name);
    if (no >= 0 && joined[no].kind === 'net') { this.tip('Un ami n’a pas encore écrit son pseudo. Il le fait sur son écran.'); return false; }
    if (no >= 0) { this.tip(joined[no].kind === 'touch' ? 'Il manque un pseudo : écrivez-le sur votre place, puis touchez Plonger.' : 'Il manque un pseudo : écrivez-le, ou appuyez sur « appeler » (H, Ctrl droite, Y) pour en tirer un au hasard.'); const e = $('name-' + no); e.focus(); return false; }
    this.sel = i; startZone(i); return true; },
  tip(t) { const e = $('tip'); e.textContent = t; e.classList.add('warn'); e.scrollIntoView({ block: 'nearest' }); },
  rename(s, name) { s.name = name; Save.d.names[s.kind + s.i] = name; Save.write(); Net.ask({ t: 'name', s: s.kind + s.i, name }); if (Net.role !== 'guest' && joined.every(j => j.name)) { $('tip').textContent = `Tout le monde a son pseudo : ${coarse() ? 'touchez Plonger' : 'Espace ou Start pour plonger'}.`; $('tip').classList.remove('warn'); } },
  randomName(s) { const l = PSEUDOS.filter(n => !joined.some(j => j.name === n)); this.rename(s, l[Math.floor(rnd(l.length))]); this.drawLobby(); },
  cards() { $('divers').innerHTML = players.map(p => `<div class="diver" style="--c:${hex(COLORS[p.idx])}"><span></span><div class="air"><i></i></div></div>`).join(''); players.forEach((p, i) => { p.card = $('divers').children[i]; p.cs = ''; }); },
  start() {
    $('lobby').hidden = $('panel').hidden = true; $('hud').hidden = false; const t = joined.some(j => j.kind === 'touch'); $('touch').hidden = !t; document.body.classList.toggle('touching', t); this.memo = 70; G.shake = 0; camInit = false; this.cards();
    this.cache = {}; this.cs = null; this.toast(G.N === 1 ? 'Seul en plongée : Bob s’occupe de la cuve' : `${G.N} plongeurs, au travail`);
  },

  // ---------- Panneaux ----------
  /** free : aucun bouton choisi d'avance, « attraper » encore tenu ne valide rien. */
  panel(html, back, free) { $('panel').innerHTML = `<div class="card">${html}</div>`; $('panel').hidden = false; this.back = back; this.foc = free ? -1 : 0; if (!free) this.focus(0); },
  focus(d) { const b = [...$('panel').querySelectorAll('button')]; if (!b.length) return; b.forEach(x => x.classList.remove('foc')); this.foc = (this.foc + d + b.length) % b.length; b[this.foc].classList.add('foc'); },
  close() { $('panel').hidden = true; const b = this.back; this.back = null; if (b) b(); },
  contracts: () => G.contracts.map(c => `<li class="${c.ok ? 'ok' : c.ko ? 'ko' : ''}">${c.c.txt(c.c.n)}${c.c.n > 1 ? ` (${Math.floor(c.v)}/${c.c.n})` : ''}</li>`).join(''),
  pause() { if (G.mode !== 'play') return; if (Net.role === 'guest') return Net.menu(); G.mode = 'pause'; Sound.vacuum(0); touchIn = Object.assign(touchIn, NONE); this.panel(`<h2>Pause</h2><p>${zone.gimmick}</p>${Net.role === 'host' ? Net.invite() : ''}<h3>Contrats</h3><ul>${this.contracts()}</ul><div class="row"><button class="go" data-a="resume">Reprendre</button><button data-a="again">Recommencer</button><button data-a="help">Commandes</button><button data-a="opts">Options</button><button data-a="quit">Quitter</button></div>${Net.role === 'host' ? Net.removable() : ''}`, () => { G.mode = 'play'; }); Net.flush(); },
  help() { const b = this.back, m = G.mode, c = coarse(), t = '<tr><th>Tactile</th><td>Manche à&nbsp;l’écran</td><td>Attraper</td><td>Action</td><td>Ohé</td></tr>'; this.panel(`<h2>Commandes</h2><table><tr><th></th><th>Nager</th><th>Attraper</th><th>Action</th><th>Appeler</th></tr>${c ? t : ''}<tr><th>Clavier 1</th><td>ZQSD ou WASD</td><td>F</td><td>G</td><td>H</td></tr><tr><th>Clavier 2</th><td>Flèches</td><td>Entrée</td><td>Maj droite${c ? '' : ' ou 0&nbsp;(pavé)'}</td><td>Ctrl droite</td></tr><tr><th>Manette</th><td>Stick</td><td>A</td><td>X ou B</td><td>Y</td></tr>${c ? '' : t}</table><p><b>Attraper</b> ramasse, vend, achète, porte et secourt. <b>Action</b> lance un objet, allume la buse, règle la puissance, découpe (maintenir) ou donne un coup de palmes.</p><p>Trois objets ou plus de la même catégorie dans le sac font un lot : ×1,5. L'oxygène se recharge à la base et sur les bulles.</p><button class="go" data-a="close">Compris</button>`, () => { if (m === 'pause') { G.mode = 'play'; this.pause(); } else this.back = b; }); },
  options() {
    const m = G.mode, c = (k, t) => `<label for="o-${k}">${t}<input type="checkbox" id="o-${k}" ${G.opts[k] ? 'checked' : ''}></label>`, r = (k, t) => `<label for="o-${k}">${t}<input type="range" id="o-${k}" min="0" max="1" step=".05" value="${G.opts[k]}"></label>`;
    this.panel(`<h2>Options</h2>${r('sfx', 'Bruitages')}${r('music', 'Musique')}${Net.role === 'guest' ? '' : c('o2', 'Oxygène limité') + c('events', 'Événements aléatoires')}${c('quality', 'Effets graphiques avancés')}${Plein.ok ? `<label for="o-plein">Plein écran<input type="checkbox" id="o-plein" ${Plein.get() ? 'checked' : ''}></label>` : ''}<div class="row" style="margin-top:16px"><button class="go" data-a="close">Fermer</button>${Net.role ? '' : '<button data-a="wipe">Effacer la sauvegarde</button>'}</div>`, () => { Save.write(); if (m === 'pause') { G.mode = 'play'; this.pause(); } });
    for (const k of ['sfx', 'music', 'o2', 'events', 'quality']) if ($('o-' + k)) $('o-' + k).addEventListener('input', e => { G.opts[k] = e.target.type === 'checkbox' ? e.target.checked : +e.target.value; applyOpts(); });
    if (Plein.ok) $('o-plein').addEventListener('input', e => Plein.set(e.target.checked));
  },
  end() {
    G.mode = 'end'; this.calm = performance.now() + 700; $('hud').hidden = $('touch').hidden = true; const r = G.result, next = G.zi + 1 < ZONES.length, best = (f) => players.reduce((a, b) => f(b) > f(a) ? b : a);
    const honours = G.N > 1 ? `<p>Employé du mois : ${esc(pname(best(p => p.st.sold).idx))}.${G.stats.sucked ? ` Recycleur en chef : ${esc(pname(best(p => p.st.sucked).idx))}.` : ''}${players.some(p => p.st.ko) ? ` Tête en l'air : ${esc(pname(best(p => p.st.ko).idx))}.` : ''}</p>` : '';
    this.panel(`<span class="stars" aria-label="${r.stars} étoiles sur 3">${'★'.repeat(r.stars)}<i>${'★'.repeat(3 - r.stars)}</i></span><h2>${zone.nom} : propre</h2><p>${mmss(G.time)}${r.record ? ', nouveau record' : ''}. Objectif ${mmss(r.tgt)}. ${Math.floor(G.credits)} ₡ en caisse.</p><table>${G.contracts.map(c => `<tr><td>${c.c.txt(c.c.n)}</td><td><b>${c.ok ? 'Rempli' : 'Manqué'}</b></td></tr>`).join('')}</table><table><tr><th></th><th>Rapporté</th><th>Collègues aspirés</th><th>Casse</th><th>Pannes d'air</th></tr>${players.map(p => `<tr><th>${esc(pname(p.idx))}</th><td>${Math.round(p.st.sold)} ₡</td><td>${p.st.sucked}</td><td>${p.st.broken}</td><td>${p.st.ko}</td></tr>`).join('')}</table>${honours}${Net.role === 'guest' ? '<p>L’hôte choisit la suite.</p><div class="row"><button data-a="net-quit">Quitter la partie</button></div>' : `<div class="row">${next ? '<button class="go" data-a="next">Zone suivante</button>' : ''}<button ${next ? '' : 'class="go"'} data-a="again">Rejouer</button><button data-a="quit">Accueil</button></div>`}`, null, Net.role === 'guest');
  },
  act(a, el) {
    if (a.startsWith('net-')) Net.act(a.slice(4), el); else if (a === 'resume' || a === 'close') this.close(); else if (a === 'again' || a === 'next') { if (this.dive(G.zi + (a === 'next'))) this.back = null; } else if (a === 'help') this.help(); else if (a === 'opts') this.options(); else if (a === 'quit') { this.back = null; Events.stop(); Save.write(); this.lobby(); }
    else if (a === 'wipe') { if (el.dataset.sure) { Save.reset(); this.back = null; this.sel = 0; this.lobby(); } else { el.dataset.sure = 1; el.textContent = 'Tout effacer, vraiment ?'; } }
  },
  key(c) {
    if (!$('panel').hidden) { if ((c === 'Escape' || c === 'KeyP') && this.back !== null) this.close(); return; }
    if (c === 'Escape' || c === 'KeyP') this.pause(); if (c === 'Space' && G.mode === 'lobby') this.dive();
  },
  /** Navigation dans les menus, au clavier comme à la manette. */
  nav() {
    const pan = !$('panel').hidden; if (G.mode === 'play' && !pan) { for (const g of padsList()) { const k = 'st' + g.index, s = !!(g.buttons[9] && g.buttons[9].pressed); if (s && !this.prev[k]) this.pause(); this.prev[k] = s; } }
    // Hors menu, ou juste après l'arrivée du bilan : on note les touches tenues sans agir, pour qu'elles ne valident rien ensuite.
    const sourd = (G.mode === 'play' && $('panel').hidden) || G.mode === 'outro' || performance.now() < this.calm;
    for (const s of sources()) {
      if (s.kind === 'touch') continue; const k = s.kind + s.i, i = readInput(s), p = this.prev[k] || (this.prev[k] = {}), dx = Math.abs(i.x) > .5 ? Math.sign(i.x) : Math.abs(i.z) > .5 && pan ? Math.sign(i.z) : 0, st = s.kind === 'gp' && i.start, stP = this.prev['st' + s.i];
      if (sourd) { /* rien */ } else if (pan) { if (dx && dx !== p.dx) this.focus(dx); if (i.grab && !p.grab) { const b = $('panel').querySelector('.foc'); if (b) { p.grab = true; b.click(); if (s.kind === 'gp') this.prev['st' + s.i] = st; return; } } if (st && !stP && this.back !== null) this.close(); }
      else if (G.mode === 'lobby') { const inn = joined.some(j => same(j, s)); if (dx && dx !== p.dx && (inn || !joined.length)) this.pick(this.sel + dx); if (i.grab && !p.grab) this.join(s); if (i.act && !p.act && inn) this.leave(s); if (i.honk && !p.honk && inn) this.randomName(joined.find(j => same(j, s))); if (st && !stP) { this.join(s); this.prev['st' + s.i] = true; this.dive(); return; } }
      p.dx = dx; p.grab = i.grab; p.act = i.act; p.honk = i.honk; if (s.kind === 'gp') this.prev['st' + s.i] = st;
    }
  },
  // ---------- Chaque image ----------
  tick(dt) {
    this.tT -= dt; if (this.tT <= 0) $('toast').style.opacity = 0;
    if ((this.rT -= dt) <= 0) { if (this.q.length) { const t = this.q.shift(); $('radioT').textContent = t; $('radio').classList.add('on'); this.rT = 3 + t.length * .045; Sound.talk(); } else $('radio').classList.remove('on'); }
    if (G.mode !== 'play') return; if ((this.memo -= dt) < 0) { this.memo = rnd(70, 120); if (!this.q.length) this.radio([MEMOS[Math.floor(rnd(MEMOS.length))]]); }
    this.set('cr', String(Math.floor(G.credits))); const pc = Math.floor(G.clean * 100); this.set('pct', String(pc)); $('fill').style.width = G.clean * 100 + '%'; this.set('tm', mmss(G.time)); this.set('combo', G.combo > 3 ? `Combo ${G.combo}` : '');
    const e = Events.cur; $('event').hidden = !e; if (e) this.set('event', `${e.titre} · ${Math.ceil(e.left)} s`);
    const cs = G.contracts.map(c => c.ok + '|' + c.ko + '|' + Math.floor(c.v)).join(); if (cs !== this.cs || !$('contracts').children.length) { this.cs = cs; $('contracts').innerHTML = this.contracts(); }
    for (const p of players) {
      const f = clamp(p.o2 / maxO2(), 0, 1), low = airOn() && f < .25; p.card.classList.toggle('low', low); p.card.querySelector('i').style.width = f * 100 + '%'; const s = `${pname(p.idx)} · ${p.ko > 0 ? 'à sec' : p.stun > 0 ? 'sonné' : `sac ${p.held.length}/${capacity()}`}`; if (p.cs !== s) { p.cs = s; p.card.firstChild.textContent = s; }
      if (p.input.kind === 'net') continue;
      if (!p.H) p.H = label('', () => V(p.pos.x, p.pos.y + 2, p.pos.z), { cls: 'hint' }); const kn = keyNames(p.input); let h = ''; if (p.stun <= 0 && p.ko <= 0) { if (nozzle.holder === p) h = nozzle.clog ? `${kn[1]} ×${nozzle.clog} : déboucher` : nozzle.on ? '' : `${kn[1]} : allumer`; else if (p.opt && !p.opt[4]) h = `${kn[0]} : ${p.opt[2]}`; else if (cutTarget(p)) h = `${kn[1]} (maintenir) : découper`; else if (!p.held.length && dXZ(p.pos, CONSOLE) < 2.8) h = `${kn[1]} : puissance ${G.vac.power}/${G.vac.max}`; } p.H.set(h);
    }
  },
};
$('zones').addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (b) UI.pick(+b.dataset.z); });
$('slots').addEventListener('click', e => { const b = e.target.closest('[data-s]'); if (!b) return; const i = +b.dataset.s; if (joined[i]) UI.leave(joined[i]); else { const c = coarse(), s = (c ? [{ kind: 'touch', i: 0 }] : []).concat(sources().filter(s => s.kind === 'gp' || (s.kind === 'kb' && (kbSeen || !c)))).find(s => !joined.some(j => same(j, s))); if (s) UI.join(s); else if (c) UI.tip('Un seul joueur au doigt. Pour jouer à plusieurs, branchez une manette ou un clavier et appuyez sur une touche.'); } });
$('slots').addEventListener('input', e => { const s = joined[+e.target.dataset.n]; if (s) UI.rename(s, e.target.value.trim()); });
$('slots').addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Escape')) { e.preventDefault(); e.target.blur(); } });
$('panel').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) UI.act(b.dataset.a, b); });
$('bDive').onclick = () => UI.dive(); $('bHelp').onclick = () => UI.help(); $('bOpt').onclick = () => UI.options(); $('bNet').onclick = () => Net.panel(); $('bPause').onclick = () => UI.pause(); if (window.appli) { $('bQuit').hidden = false; $('bQuit').onclick = appli.quitter; }
document.querySelectorAll('button').forEach(b => b.addEventListener('keydown', e => { if (e.code === 'Space') e.preventDefault(); }));
setupTouch();
