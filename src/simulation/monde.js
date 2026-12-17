/* ============================================================
   PixelGod — Monde : grille de tiles, propagation des biomes,
   incendies, horloge du monde et pas de simulation.
   La carte stocke : terrain (Uint8), altitude/temp/humidité (Uint8
   normalisés 0-255), claims de royaumes (Uint16 = id+1, 0 = libre).
   Un ensemble de tiles "sales" permet au moteur de rendu de ne
   redessiner que ce qui a changé.
   ============================================================ */
window.PG = window.PG || {};

PG.CarteTuiles = class {
  constructor(l, h) {
    this.l = l; this.h = h;
    this.terrain = new Uint8Array(l * h);
    this.altitude = new Uint8Array(l * h);
    this.temp = new Uint8Array(l * h);
    this.humid = new Uint8Array(l * h);
    this.eau = new Uint8Array(l * h);   /* hauteur d'eau (0 = sec, 255 = très profond) */
    this.fert = new Uint8Array(l * h);  /* fertilité réelle du sol (évolue) */
    this.claims = new Uint16Array(l * h); /* id royaume + 1 */
    this.sales = new Set(); /* index des tiles à redessiner */
    this.claimsChange = false; /* frontières à recharger */
    this.niveauMer = 0.42;     /* niveau de la mer (0..1), posé par la génération */
  }
  idx(x, y) { return y * this.l + x; }
  dans(x, y) { return x >= 0 && y >= 0 && x < this.l && y < this.h; }
  /* attention : `terrain` est le tableau brut ; lire avec terrain[idx(x,y)] */
  alt(x, y) { return this.dans(x, y) ? this.altitude[this.idx(x, y)] / 255 : 0; }
  /* attention : `temp` et `humid` sont les tableaux bruts (0-255) */
  claim(x, y) { return this.dans(x, y) ? this.claims[this.idx(x, y)] - 1 : -1; }
  setClaim(x, y, idRoyaume) {
    if (!this.dans(x, y)) return;
    this.claims[this.idx(x, y)] = idRoyaume + 1;
    this.claimsChange = true;
    this.marquerSale(x, y);
  }
  /* Place un terrain avec des valeurs climatiques (0..1) */
  placer(x, y, terrain, alt, t, h) {
    if (!this.dans(x, y)) return;
    const i = this.idx(x, y);
    this.terrain[i] = terrain;
    this.altitude[i] = Math.round(PG.clamp(alt ?? 0.5, 0, 1) * 255);
    this.temp[i] = Math.round(PG.clamp(t ?? 0.5, 0, 1) * 255);
    this.humid[i] = Math.round(PG.clamp(h ?? 0.5, 0, 1) * 255);
    this.marquerSale(x, y);
  }
  peindre(x, y, terrain) {
    if (!this.dans(x, y)) return;
    const i = this.idx(x, y);
    if (this.terrain[i] === terrain) return;
    this.terrain[i] = terrain;
    const def = PG.TERRAINS[terrain];
    /* garde l'altitude cohérente avec le terrain posé */
    if (def.eau) this.altitude[i] = Math.min(this.altitude[i], 100);
    if (terrain === PG.T.montagne) this.altitude[i] = 235;
    if (terrain === PG.T.lave) this.altitude[i] = Math.max(this.altitude[i], 200);
    this.marquerSale(x, y);
  }
  peindreDisque(cx, cy, r, terrain) {
    const r2 = r * r;
    for (let y = cy - r; y <= cy + r; y++)
      for (let x = cx - r; x <= cx + r; x++)
        if ((x - cx) * (x - cx) + (y - cy) * (y - cy) <= r2) this.peindre(x, y, terrain);
  }
  marquerSale(x, y) { if (this.dans(x, y)) this.sales.add(this.idx(x, y)); }
  marquerPropre() { for (let i = 0; i < this.terrain.length; i++) this.sales.add(i); }
};

/* ---------- État global du monde ---------- */
PG.Monde = class {
  constructor() {
    this.carte = null;
    this.tick = 0;
    this.anneeDepart = 0;
    this.ticksParAn = 120; /* 120 pas = 1 an à vitesse x1 */
    this.creatures = [];
    this.villages = [];
    this.royaumes = [];
    this.feu = new Map();   /* index tile → pas restants avant extinction */
    this.maladies = new Set(); /* ids de créatures malades */
    this.prochainId = 1;
    this.eres = [{ annee: 0, nom: 'Âge des Origines' }];
    this.ereActuelle = 'Âge des Origines';
    this.stats = { naissances: 0, morts: 0, guerres: 0, catastrophes: 0 };
    this.historiquePop = []; /* échantillonné pour les graphiques */
    this.tempModif = 0;      /* ère glaciaire / canicule en cours */
    this.tempReste = 0;      /* pas restants du modificateur */
    this.sablesMouvants = new Set(); /* tuiles de sables mouvants (déserts) */
    this.empreintes = [];    /* traces de pas {i, t} sur le sable, s'effacent */
  }
  annee() { return this.anneeDepart + Math.floor(this.tick / this.ticksParAn); }
  nouvelleId() { return this.prochainId++; }
  creature(id) { return this.creatures.find(c => c.id === id); }
  village(id) { return this.villages.find(v => v.id === id); }
  royaume(id) { return this.royaumes.find(r => r.id === id); }

  /* Change l'ère affichée si un grand événement le justifie */
  changerEre(nom) {
    if (this.ereActuelle === nom) return;
    this.ereActuelle = nom;
    this.eres.push({ annee: this.annee(), nom });
  }

  /* Un pas de simulation (appelé n fois par frame selon la vitesse) */
  pas() {
    const m = this;
    m.tick++;
    const annee = m.annee();

    /* Horloge climatique : ères glaciaires / canicules temporaires */
    if (m.tempReste > 0) { m.tempReste--; if (m.tempReste === 0) m.tempModif = 0; }

    PG.propagerBiomes(m);
    PG.pasFeu(m);
    /* Physique du terrain : eau qui coule, érosion, sable, fertilité… */
    if (PG.Physique) PG.Physique.pas(m);

    /* Créatures (itération inversée pour permettre les retraits) */
    for (let i = m.creatures.length - 1; i >= 0; i--) {
      const c = m.creatures[i];
      try { PG.pasCreature(m, c); } catch (e) { m.creatures.splice(i, 1); }
    }
    /* Villages et royaumes */
    for (const v of m.villages) PG.pasVillage(m, v);
    if (m.tick % 15 === 0) for (const r of m.royaumes) PG.pasRoyaume(m, r);
    if (m.tick % 60 === 0) PG.diplomatie(m);

    /* Événements automatiques : tirage une fois par an */
    if (m.tick % m.ticksParAn === 0) PG.tirerEvenementsAuto(m);

    /* Échantillonnage statistique et détection d'ère */
    if (m.tick % 60 === 0) PG.echantillonnerStats(m);
    if (m.stats.guerres > 0 && m.ereActuelle !== 'Âge des Guerres' &&
        m.tick % m.ticksParAn === 0 && PG.rng.chance(0.5)) m.changerEre('Âge des Guerres');
  }

  /* Supprime une créature (mise à jour propre des références) */
  retirerCreature(c) {
    const i = this.creatures.indexOf(c);
    if (i >= 0) this.creatures.splice(i, 1);
    this.maladies.delete(c.id);
    if (c.id) { /* retire des listes roi/héros éventuelles */
      const r = c.royaume >= 0 && this.royaume(c.royaume);
      if (r && r.roi === c.id) { r.roi = -1; PG.elireRoi(this, r); }
    }
  }
};

/* ---------- Propagation progressive des biomes ---------- */
PG.propagerBiomes = function (monde) {
  const carte = monde.carte;
  const essais = Math.max(30, Math.round(carte.l * carte.h * 0.002));
  for (let n = 0; n < essais; n++) {
    const x = (PG.rng.next() * carte.l) | 0, y = (PG.rng.next() * carte.h) | 0;
    const i = carte.idx(x, y);
    const def = PG.TERRAINS[carte.terrain[i]];
    if (!def.propage || !def.propage.length) continue;
    /* climat : le froid gèle l'eau voisine, la chaleur assèche */
    let t = carte.temp[i] / 255 + monde.tempModif * 0.5;
    const voisins = [];
    if (x > 0) voisins.push(i - 1);
    if (x < carte.l - 1) voisins.push(i + 1);
    if (y > 0) voisins.push(i - carte.l);
    if (y < carte.h - 1) voisins.push(i + carte.l);
    const vi = voisins[(PG.rng.next() * voisins.length) | 0];
    const vt = carte.terrain[vi];
    const vdef = PG.TERRAINS[vt];
    /* gel : eau froide → glace (neige), toundra gagne sur eau */
    if ((def.id === 'neige' || def.id === 'toundra') && vdef.eau && t < 0.22 && PG.rng.chance(0.05)) {
      carte.terrain[vi] = PG.T.neige; carte.marquerSale(vi % carte.l, (vi / carte.l) | 0); continue;
    }
    /* lave gagne sur tout terrain chaud voisin */
    if (def.id === 'lave' && !vdef.eau && vt !== PG.T.lave && PG.rng.chance(0.1)) {
      carte.terrain[vi] = PG.T.lave; carte.marquerSale(vi % carte.l, (vi / carte.l) | 0); continue;
    }
    /* propagation normale définie par le terrain */
    for (const [cible, p] of def.propage) {
      if (PG.rng.chance(p)) {
        const ti = PG.TERRAINS[PG.TERRAIN_PAR_ID[cible]];
        if (!ti) continue; /* terrain cible inconnu : ignoré */
        /* ne remplace pas les biomes magiques avec du banal */
        if ((vt === PG.T.enchante || vt === PG.T.celeste) && ti.fertile < 1) continue;
        carte.terrain[vi] = ti.index;
        carte.marquerSale(vi % carte.l, (vi / carte.l) | 0);
        break;
      }
    }
  }
};

/* ---------- Incendies : consommation des tiles et des créatures ---------- */
PG.pasFeu = function (monde) {
  const carte = monde.carte;
  /* la lave allume les tiles brûlables voisines */
  if (monde.tick % 4 === 0) {
    for (let n = 0; n < 200; n++) {
      const x = (PG.rng.next() * carte.l) | 0, y = (PG.rng.next() * carte.h) | 0;
      if (carte.terrain[carte.idx(x, y)] === PG.T.lave) {
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x + dx, ny = y + dy;
          if (carte.dans(nx, ny)) PG.allumerFeu(monde, nx, ny);
        }
      }
    }
  }
  /* pluie : éteint aléatoirement des feux si la météo est activée */
  if (PG.parametres.meteo && PG.rng.chance(0.15)) {
    const cles = [...monde.feu.keys()];
    for (let n = 0; n < Math.min(30, cles.length); n++) {
      const k = cles[(PG.rng.next() * cles.length) | 0];
      if (PG.rng.chance(0.5)) monde.feu.delete(k);
    }
  }
  /* le feu se propage et dévore la végétation */
  const aProliferer = [];
  for (const [i, ttl] of monde.feu) {
    const nt = ttl - 1;
    if (nt <= 0) {
      monde.feu.delete(i);
      const x = i % carte.l, y = (i / carte.l) | 0;
      const t = carte.terrain[i];
      /* le feu transforme : forêt → plaine, plaine → sable */
      if (t === PG.T.foret || t === PG.T.bouleau || t === PG.T.jungle) carte.peindre(x, y, PG.T.plaine);
      else if (t === PG.T.plaine || t === PG.T.savane) carte.peindre(x, y, PG.T.sable);
      continue;
    }
    monde.feu.set(i, nt);
    if (PG.rng.chance(0.06)) aProliferer.push(i);
  }
  for (const i of aProliferer) {
    const x = i % carte.l, y = (i / carte.l) | 0;
    const dx = PG.rng.int(-1, 1), dy = PG.rng.int(-1, 1);
    if (carte.dans(x + dx, y + dy)) PG.allumerFeu(monde, x + dx, y + dy);
  }
  /* le feu blesse les créatures dessus */
  for (const c of monde.creatures) {
    const i = carte.idx(c.x | 0, c.y | 0);
    if (monde.feu.has(i) && !PG.estImmune(c, 'feu')) PG.blesser(monde, c, 4, 'feu');
  }
};

/* Allume une tile (si brûlable et pas déjà en feu) */
PG.allumerFeu = function (monde, x, y) {
  const carte = monde.carte;
  if (!carte.dans(x, y)) return;
  const i = carte.idx(x, y);
  if (monde.feu.has(i) || !PG.TERRAINS[carte.terrain[i]].brule) return;
  monde.feu.set(i, 12 + PG.rng.int(0, 10));
};

/* Étend un incendie sur un rayon */
PG.incendie = function (monde, cx, cy, r) {
  for (let y = cy - r; y <= cy + r; y++)
    for (let x = cx - r; x <= cx + r; x++)
      if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r && PG.rng.chance(0.7)) PG.allumerFeu(monde, x, y);
};

/* ---------- Statistiques et graphiques ---------- */
PG.echantillonnerStats = function (monde) {
  const pop = {};
  for (const r of monde.royaumes) pop[r.id] = 0;
  for (const c of monde.creatures) if (c.royaume >= 0) pop[c.royaume] = (pop[c.royaume] || 0) + 1;
  monde.historiquePop.push({ annee: monde.annee(), pop });
  if (monde.historiquePop.length > 240) monde.historiquePop.shift();
};
