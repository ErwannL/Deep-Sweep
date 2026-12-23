// Deep Sweep — données de jeu : objets, zones, améliorations, contrats.
// Tout l'équilibrage se fait ici, sans toucher au reste du code.
'use strict';

const COLORS = [0xffc21a, 0xff4f6d, 0x3fc8ff, 0x86e84a];
const hex = c => '#' + c.toString(16).padStart(6, '0');

// Dimensions du terrain. La base est au sud (z élevé), le large au nord.
const ARENA = 38, BASE_Z = 30, SOUTH = BASE_Z + 15;

// Plus on est nombreux, plus la zone est chargée (indice = joueurs - 1).
const DENSITY = [1.25, 1.6, 2, 2.3];

const CATS = {
  metal: { nom: 'métal', col: '#ff9d4d' },
  plastique: { nom: 'plastique', col: '#58d3ff' },
  mineral: { nom: 'minéral', col: '#c9a7ff' },
  precieux: { nom: 'précieux', col: '#ffd94a' },
  vegetal: { nom: 'végétal', col: '#8fd14f' },
};

// r : rayon · val : prix · sink > 0 coule, float : hauteur de flottaison
// clog : bouche le tuyau et le tapis (nom masculin, repris dans les messages) · fragile : casse à puissance 4+ · boom : explose à puissance 4+
const TYPES = {
  canette:   { nom: 'Canette', cat: 'metal', r: .42, val: 1, sink: .7 },
  bouteille: { nom: 'Bouteille', cat: 'plastique', r: .5, val: 2, float: 3.2 },
  tong:      { nom: 'Tong', cat: 'plastique', r: .5, val: 3, float: 2.4 },
  ferraille: { nom: 'Ferraille', cat: 'metal', r: .55, val: 4, sink: 1 },
  boulon:    { nom: 'Boulon', cat: 'metal', r: .45, val: 3, sink: 1.2 },
  pneu:      { nom: 'Pneu', cat: 'plastique', r: .8, val: 8, sink: .8 },
  caddie:    { nom: 'Caddie', cat: 'metal', r: 1, val: 12, sink: 1, clog: true },
  helice:    { nom: 'Hélice', cat: 'metal', r: .95, val: 20, sink: 1.2 },
  plaque:    { nom: "Plaque d'épave", cat: 'metal', r: .8, val: 25, sink: 1 },
  hublot:    { nom: 'Hublot', cat: 'precieux', r: .65, val: 35, sink: .9, glow: .12 },
  vase:      { nom: 'Vase', cat: 'precieux', r: .6, val: 25, sink: .7, fragile: true, glow: .25 },
  amphore:   { nom: 'Amphore', cat: 'precieux', r: .75, val: 45, sink: .8, fragile: true, glow: .2 },
  baril:     { nom: 'Baril', cat: 'metal', r: .85, val: 18, sink: .8, boom: true },
  flotteur:  { nom: 'Flotteur de pêche', cat: 'plastique', r: .55, val: 9, float: 2.8 },
  filet:     { nom: 'Bout de filet', cat: 'plastique', r: .7, val: 13, sink: .6 },
  obsidienne:{ nom: 'Obsidienne', cat: 'mineral', r: .55, val: 7, sink: 1.2 },
  minerai:   { nom: 'Minerai', cat: 'mineral', r: .6, val: 12, sink: 1.2, glow: .1 },
  cristal:   { nom: 'Cristal', cat: 'precieux', r: .6, val: 40, sink: .8, glow: .55 },
  geode:     { nom: 'Géode', cat: 'precieux', r: .75, val: 60, sink: 1, fragile: true, glow: .35 },
  os:        { nom: 'Vieil os', cat: 'mineral', r: .55, val: 9, sink: .7 },
  perle:     { nom: 'Perle noire', cat: 'precieux', r: .5, val: 70, sink: .7, glow: .6 },
  relique:   { nom: 'Relique', cat: 'precieux', r: .7, val: 110, sink: .9, fragile: true, glow: .5 },
  // Objets bonus : ne comptent pas dans la propreté.
  piece:     { nom: 'Pièce', cat: 'precieux', r: .42, val: 6, sink: .5, glow: .6, bonus: 60 },
  algue:     { nom: "Paquet d'algues", cat: 'vegetal', r: .7, val: 6, sink: .35, clog: true, bonus: 60 },
  cube:      { nom: 'Cube compacté', cat: 'metal', r: .75, val: 0, sink: 1, bonus: 40 },
};

const ZONES = [
  {
    id: 'lagon', nom: 'Le Lagon', sous: 'Premier jour', time: 420,
    gimmick: 'Un courant traverse la crique et emporte ce qui flotte.',
    items: { canette: 62, bouteille: 48, tong: 32, pneu: 20, ferraille: 24, caddie: 7, vase: 9 },
    piles: [[-22, -22], [20, -18], [-5, -26], [25, 8], [-25, 8], [5, 4]],
    giants: [
      { nom: 'Coffre', kind: 'coffre', x: 18, z: -29, need: 2, val: 250 },
      { nom: 'Pédalo-cygne', kind: 'cygne', x: -28, z: -29, need: 3, val: 450 },
    ],
    currents: [{ z0: -12, z1: -6, fx: 3.5 }], bubbles: [[-20, -14], [16, -4]],
    look: { dirty: 0x4d7a6a, clean: 0x18b3cf, floorD: 0x6d6a4e, floorC: 0xe6c888, rock: 0x7d8f86, sun: 2.35, hemi: 1.7, caustic: 1, grass: 0x4fd07a, coral: [0xff6f91, 0xffa23f, 0xc86bff, 0xff4d4d, 0x35d0ba] },
    music: { root: 220, scale: [0, 2, 4, 7, 9], bpm: 92 },
  },
  {
    id: 'cimetiere', nom: 'Le Cimetière des Bateaux', sous: 'Le poids du métal', time: 480,
    gimmick: 'Découpez les épaves : maintenez « action » contre la coque.',
    items: { ferraille: 50, boulon: 46, canette: 34, bouteille: 34, pneu: 16, helice: 14, hublot: 13, caddie: 6, amphore: 9 },
    piles: [[-24, 4], [24, -2], [0, -30], [-8, -10], [12, 10], [30, -28]],
    giants: [
      { nom: 'Ancre de paquebot', kind: 'ancre', x: 27, z: -14, need: 3, val: 900 },
      { nom: 'Cloche de navire', kind: 'cloche', x: -31, z: -8, need: 2, val: 600 },
    ],
    cuts: [
      { kind: 'epave', nom: 'Rouille-Majesté', x: -18, z: -24, r: 5.5, hp: 45, rot: .5, give: ['plaque', 14] },
      { kind: 'epave', nom: 'Le Petit Naufrage', x: 13, z: -20, r: 5.5, hp: 38, rot: -.7, give: ['plaque', 10] },
      { kind: 'epave', nom: 'Joséphine II', x: 0, z: 2, r: 5.5, hp: 32, rot: 1.4, give: ['plaque', 8] },
    ],
    currents: [{ z0: -16, z1: -11, fx: -4 }], bubbles: [[-30, -30], [22, 12]],
    look: { dirty: 0x3c4a3c, clean: 0x2b8f9a, floorD: 0x4c4a3a, floorC: 0xc9b98a, rock: 0x5e6b62, sun: 2, hemi: 1.5, caustic: .7, grass: 0x6fae5a, coral: [0xe8743b, 0xd94f70, 0xf0b541, 0x5fb3a3] },
    music: { root: 196, scale: [0, 2, 3, 7, 10], bpm: 80 },
  },
  {
    id: 'foret', nom: "La Forêt d'Algues", sous: "Tout s'emmêle", time: 510,
    gimmick: "Les algues ralentissent tout et bouchent l'aspirateur. Coupez-les : elles repoussent.",
    items: { filet: 44, flotteur: 42, bouteille: 40, canette: 40, ferraille: 30, tong: 24, pneu: 14, amphore: 12, hublot: 8, caddie: 4 },
    piles: [[-24, -22], [24, -24], [-26, 6], [26, 6], [-4, -12], [8, 10]],
    giants: [
      { nom: 'Baleine prisonnière', kind: 'baleine', x: 4, z: -29, need: 1, val: 1300, chains: true, whale: true },
      { nom: 'Casier à homards', kind: 'casier', x: -31, z: -31, need: 2, val: 1000 },
    ],
    // soft : on nage à travers, ne compte pas dans la propreté et repousse après la coupe.
    cuts: [
      { kind: 'filet', nom: 'Filet bâbord', x: -5, z: -28, r: 1.2, hp: 18, rot: 0 },
      { kind: 'filet', nom: 'Filet tribord', x: 13, z: -28, r: 1.2, hp: 18, rot: 1 },
      { kind: 'filet', nom: 'Filet de tête', x: 4, z: -20, r: 1.2, hp: 18, rot: 2 },
      ...[[-13, -20], [-13, -7], [-28, -11], [13, -11], [28, -13], [0, -3], [-19, 6], [18, 5]].map(([x, z], i) => ({ kind: 'algue', nom: "Touffe d'algues", x, z, r: 3, hp: 9, rot: i, soft: true, give: ['algue', 2] })),
    ],
    currents: [{ z0: -1, z1: 4, fx: 3 }], bubbles: [[-20, -15], [21, -4]], kelp: true,
    look: { dirty: 0x4a4a1e, clean: 0x2fa37c, floorD: 0x4d4a2c, floorC: 0xd9c27a, rock: 0x5f6b48, sun: 2.2, hemi: 1.5, hemiC: 0xfff0c0, sunC: 0xffd98a, rayC: 0xffe08a, caustic: .8, grass: 0x7fc043, coral: [0xffb23f, 0xff7f50, 0xf0d04a, 0x4fd0a0] },
    music: { root: 185, scale: [0, 2, 4, 7, 9], bpm: 86 },
  },
  {
    id: 'volcan', nom: 'Le Volcan Sous-Marin', sous: 'Ça chauffe', time: 540,
    gimmick: "Les geysers éjectent tout. La lave vide l'oxygène.",
    items: { obsidienne: 80, minerai: 66, ferraille: 46, canette: 40, baril: 22, cristal: 20, geode: 14, helice: 12 },
    piles: [[-26, -20], [26, -22], [-24, 8], [24, 8], [-8, -32], [10, -33]],
    giants: [
      { nom: 'Géode géante', kind: 'geodeG', x: -31, z: -31, need: 3, val: 1800 },
      { nom: 'Tête de tiki', kind: 'tiki', x: 31, z: -31, need: 2, val: 1200 },
    ],
    cuts: [
      { kind: 'roche', nom: 'Dôme cristallin', x: 19, z: -8, r: 3.2, hp: 26, rot: 0, give: ['cristal', 8] },
      { kind: 'roche', nom: 'Dôme fendu', x: -17, z: -6, r: 3.2, hp: 26, rot: 2, give: ['cristal', 8] },
    ],
    volcano: { x: 0, z: -15, r: 7 }, lava: [[-12, -26, 3.6], [13, -27, 3.2], [-31, -4, 3], [32, -6, 3.2]],
    geysers: [[-22, -14], [8, -2], [22, 1], [-9, 6], [26, -28]],
    currents: [], bubbles: [[-33, 14], [33, 14]],
    look: { dirty: 0x3a2226, clean: 0x2c5f86, floorD: 0x2f2728, floorC: 0x6f5a62, rock: 0x3a3036, sun: 1.6, hemi: 1.2, hemiC: 0xffc9b0, sunC: 0xffb68a, rayC: 0xff9a6a, caustic: .35, grass: 0xc7522f, coral: [0xff7a3d, 0xffb03b, 0xff4b5c, 0xd35bff] },
    music: { root: 164.8, scale: [0, 1, 5, 7, 8], bpm: 104 },
  },
  {
    id: 'fosse', nom: 'La Fosse Abyssale', sous: 'Le noir', time: 600, dark: true,
    gimmick: 'Seules vos lampes éclairent. La baudroie chasse les plongeurs isolés.',
    items: { os: 72, canette: 56, bouteille: 56, ferraille: 54, baril: 20, helice: 16, perle: 26, relique: 14, hublot: 14 },
    piles: [[-24, -18], [22, -20], [-20, 8], [24, 6], [0, -8], [-30, -32]],
    giants: [
      { nom: 'Nautilette', kind: 'nautilette', x: 4, z: -28, need: 4, val: 5000, chains: true },
      { nom: 'Coffre du roi', kind: 'coffre', x: 31, z: -32, need: 2, val: 1500 },
    ],
    cuts: [
      { kind: 'chaine', nom: 'Chaîne bâbord', x: -5, z: -27, r: 1.2, hp: 18, rot: 0 },
      { kind: 'chaine', nom: 'Chaîne tribord', x: 13, z: -27, r: 1.2, hp: 18, rot: 0 },
      { kind: 'chaine', nom: 'Chaîne de proue', x: 4, z: -20, r: 1.2, hp: 18, rot: 0 },
    ],
    angler: true,
    currents: [], bubbles: [[-14, -14], [16, -10], [30, 12]],
    look: { dirty: 0x040b12, clean: 0x0a3350, floorD: 0x32363c, floorC: 0x6f8fa0, rock: 0x3a4652, sun: .12, hemi: .2, caustic: .05, grass: 0x2fe0c8, coral: [0x35ffd2, 0x5c8bff, 0xd05cff, 0xff5ca8] },
    music: { root: 146.8, scale: [0, 2, 3, 7, 8], bpm: 66 },
  },
];

// perso : prix réduit en équipe (GDD §6.3)
const UPG = [
  { id: 'sac', nom: 'Sac', cost: 25, max: 3, perso: true, desc: ['porter 4 objets', 'porter 6 objets', 'porter 9 objets'] },
  { id: 'pince', nom: 'Pince télescopique', cost: 40, max: 2, perso: true, desc: ['portée ×1,6', 'portée ×2,2'] },
  { id: 'palmes', nom: 'Palmes', cost: 50, max: 3, perso: true, desc: ['vitesse +15 %', 'vitesse +30 %', 'vitesse +45 %'] },
  { id: 'o2', nom: 'Bouteille', cost: 45, max: 3, perso: true, desc: ['oxygène +50 %', 'oxygène +100 %', 'oxygène +150 %'] },
  { id: 'lampe', nom: 'Lampe', cost: 60, max: 2, perso: true, desc: ['éclaire plus loin', 'projecteur'] },
  { id: 'turbo', nom: 'Turbo aspirateur', cost: 75, max: 2, desc: ['puissance max 4', 'puissance max 5'] },
  { id: 'cuve', nom: 'Cuve et tuyau', cost: 70, max: 2, desc: ['50 objets, tuyau 78 m', '80 objets, tuyau 100 m'] },
  { id: 'tapis', nom: 'Tapis rapide', cost: 60, max: 2, desc: ['convoyeur ×2', 'convoyeur ×3'] },
  { id: 'compact', nom: 'Compacteur', cost: 280, max: 2, desc: ['6 objets du même type : ×1,5', '×2'] },
  { id: 'aimant', nom: 'Aimant de ceinture', cost: 220, max: 2, desc: ['attire le métal', 'attire plus loin'] },
  { id: 'ballons', nom: 'Ballons', cost: 150, max: 2, desc: ['objets géants légers', 'encore plus légers'] },
  { id: 'crabe', nom: 'Crabe Pinçou', cost: 450, max: 3, desc: ['un crabe ramasse seul', 'deux crabes', 'trois crabes'] },
];

// goal(zone) → objectif, get(stats) → avancement. fail : contrat perdu si vrai.
const CONTRACTS = [
  { id: 'lots', txt: n => `Vendre ${n} lots triés (3 objets ou plus de la même catégorie)`, n: 4, get: s => s.lots, pay: 80 },
  { id: 'poulpe', txt: () => 'Attraper le poulpe voleur', n: 1, get: s => s.octo, pay: 90 },
  { id: 'soin', txt: () => 'Finir sans casser un seul objet fragile', n: 1, get: (s, done) => done && !s.broken ? 1 : 0, fail: s => s.broken > 0, pay: 120 },
  { id: 'aspi', txt: n => `Aspirer ${n} objets`, n: 90, get: s => s.vac, pay: 70 },
  { id: 'combo', txt: n => `Enchaîner un combo de vente de ${n}`, n: 20, get: s => s.bestCombo, pay: 80 },
  { id: 'lancer', txt: n => `Vendre ${n} objets en les lançant sur le comptoir`, n: 6, get: s => s.dunk, pay: 90 },
  { id: 'geant', txt: () => 'Livrer un objet géant en moins de 4 minutes', n: 1, get: s => s.fastGiant, fail: (s, t) => !s.fastGiant && t > 240, pay: 110 },
  { id: 'sprint', txt: () => 'Atteindre 50 % de propreté en 5 minutes', n: 1, get: s => s.half, fail: (s, t) => !s.half && t > 300, pay: 100 },
  { id: 'recycle', txt: () => 'Aspirer un collègue', n: 1, get: s => s.sucked, pay: 60, multi: true, needs: g => g.vac.max >= 4 },
  { id: 'cubes', txt: n => `Vendre ${n} cubes compactés`, n: 6, get: s => s.cubes, pay: 110, needs: g => g.lvl('compact') > 0 },
];

// Pseudos proposés au hasard, pour qui joue sans clavier.
const PSEUDOS = ['Bulot', 'Corail', 'Tuba', 'Oursin', 'Crevette', 'Hublot', 'Plancton', 'Bigorneau', 'Sardine', 'Palourde', 'Moussaillon', 'Turbot', 'Étoile', 'Triton', 'Homard', 'Ancre'];

const RADIO = {
  lagon: ['Ici M. Abysso. Bienvenue chez Abysso & Fils. La crique doit briller avant ce soir.', "Prenez la buse orange près de la cuve, puis « action » pour l'allumer.", "Surveillez votre oxygène. Le matériel coûte cher. Vous aussi, un peu."],
  cimetiere: ['Le Rouille-Majesté a coulé avec ma vaisselle. Découpez-moi tout ça.', "Maintenez « action » contre une coque pour la découper. À plusieurs, c'est plus rapide."],
  foret: ['La Forêt d’Algues. Tout pousse, sauf mon chiffre d’affaires.', "Maintenez « action » dans les algues pour les couper. Elles repousseront, elles n'ont que ça à faire.", "Une baleine est prise dans des filets, au fond. Coupez les trois : l'assurance paie bien."],
  volcan: ["Le volcan est éteint. Enfin, c'est ce que dit la brochure.", 'Un geyser qui rougit va cracher. Écartez-vous, ou profitez du voyage.'],
  fosse: ['On ne voit rien, donc officiellement tout va bien.', "La Nautilette est enchaînée au fond. Coupez les trois chaînes et ramenez-la-moi.", "Si une jolie lumière s'approche de vous, ce n'est pas un collègue. Foncez dedans."],
};
const MEMOS = ['Rappel : les requins ne sont pas des collègues.', 'La pause déjeuner est reportée à la semaine prochaine.', "Le collègue aspiré n'est pas un accident du travail, c'est du recyclage.", "Bob a été élu employé du mois. Bob est le seul à avoir voté.", 'Merci de ne plus nourrir la cuve.', "J'ai vu quelqu'un flotter sans rien faire. Je note."];
