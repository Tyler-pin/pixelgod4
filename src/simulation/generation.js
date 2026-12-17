/* ============================================================
   PixelGod — Génération procédurale du monde
   Paramètres exposés au joueur :
     graine, niveauMer (0..1), iles (0..1), montagnes (0..1),
     humidite (0..1), temperature (0..1), taille (tuiles)
   Produit une CarteTuiles complète (terrain, altitude, température,
   humidité) ainsi que les lacs, rivières et volcans d'origine.
   ============================================================ */
window.PG = window.PG || {};

/* Classification altitude/température/humidité → terrain */
PG.classifierTerrain = function (e, t, h, mer) {
  if (e < mer - 0.07) return PG.T.ocean;
  if (e < mer) return PG.T.eau;
  if (e < mer + 0.022) return PG.T.sable;
  if (e > mer + 0.62) return PG.T.montagne;
  if (e > mer + 0.5) return PG.T.colline;
  /* Climats : froid → neige/toundra ; chaud et sec → désert/savane ;
     chaud et humide → jungle ; tempéré → plaine/forêt */
  if (t < 0.18) return h > 0.35 ? PG.T.neige : PG.T.toundra;
  if (t < 0.32) return h > 0.5 ? PG.T.bouleau : PG.T.toundra;
  if (t > 0.78) {
    if (h < 0.25) return PG.T.desert;
    if (h > 0.65) return PG.T.jungle;
    return PG.T.savane;
  }
  if (h > 0.68) return PG.T.marais;
  if (h > 0.5) return PG.T.foret;
  if (h > 0.3) return PG.T.plaine;
  return PG.T.savane;
};

/* Crée une nouvelle carte (grille + données) à partir des options */
PG.genererMonde = function (opts) {
  const taille = PG.clamp(opts.taille | 0, 64, 4096);
  const largeur = PG.clamp((opts.l || taille) | 0, 64, 4096);
  const hauteur = PG.clamp((opts.h || taille) | 0, 64, 4096);
  const mer = PG.clamp(opts.niveauMer ?? 0.42, 0.05, 0.9);
  const iles = PG.clamp(opts.iles ?? 0.5, 0, 1);
  const montagnes = PG.clamp(opts.montagnes ?? 0.5, 0, 1);
  const humGlob = PG.clamp(opts.humidite ?? 0.5, 0, 1);
  const tempGlob = PG.clamp(opts.temperature ?? 0.5, 0, 1);
  const graine = opts.graine ?? ('monde-' + (Math.random() * 1e9 | 0));

  const carte = new PG.CarteTuiles(largeur, hauteur);
  const rng = new PG.Alea(graine);
  carte.graine = graine;
  carte.niveauMer = mer;

  const fElev = PG.creerFbm(rng.int(0, 1e9), 5, 32);
  const fTemp = PG.creerFbm(rng.int(0, 1e9), 3, 16);
  const fHum  = PG.creerFbm(rng.int(0, 1e9), 3, 16);
  const echelle = 5.5 / Math.max(largeur, hauteur); /* fréquence spatiale */

  for (let y = 0; y < hauteur; y++) {
    for (let x = 0; x < largeur; x++) {
      /* iles : atténuation radiale vers les bords (plus fort = océan au bord) */
      const nx = x / largeur - 0.5, ny = y / hauteur - 0.5;
      const dist = Math.min(1, Math.sqrt(nx * nx + ny * ny) * 2);
      const masque = 1 - dist * dist * (0.4 + iles * 0.9);
      let e = fElev(x * echelle * 32, y * echelle * 32) * masque;
      e = PG.clamp(e * (0.7 + montagnes * 0.9), 0, 1);
      /* gradients : froid au nord, chaud au sud, pondéré par le choix global */
      const lat = y / hauteur;
      let t = PG.clamp(fTemp(x * echelle * 16, y * echelle * 16) * 0.5 + lat * 0.7, 0, 1);
      t = PG.clamp(t * 0.6 + tempGlob * 0.55 - 0.05, 0, 1);
      const h = PG.clamp(fHum(x * echelle * 16 + 40, y * echelle * 16 + 40) * 0.6 + humGlob * 0.5 - 0.05, 0, 1);
      const terrain = PG.classifierTerrain(e, t, h, mer);
      /* écriture directe (rapide) : le premier remplissage visuel est
         fait par le moteur, pas besoin de marquer les tuiles sales */
      const i = y * largeur + x;
      carte.terrain[i] = terrain;
      carte.altitude[i] = Math.round(e * 255);
      carte.temp[i] = Math.round(t * 255);
      carte.humid[i] = Math.round(h * 255);
      /* eau : profondeur initiale (océan profond → lac peu profond) */
      if (PG.TERRAINS[terrain].eau) {
        const prof = terrain === PG.T.ocean ? 1
          : PG.clamp((mer - e) / 0.22 + 0.25, 0.25, 0.9);
        carte.eau[i] = Math.round(prof * 255);
      }
      /* fertilité initiale selon le terrain */
      carte.fert[i] = Math.round(PG.TERRAINS[terrain].fertile * 255);
    }
  }

  /* Sables mouvants : rares poches de 3-5 tuiles dans les déserts */
  carte.sablesMouvants = new Set();
  const nbPoches = Math.max(4, ((largeur * hauteur) / 30000) | 0);
  for (let n = 0; n < nbPoches * 6 && carte.sablesMouvants.size < nbPoches; n++) {
    const sx = rng.int(2, largeur - 3), sy = rng.int(2, hauteur - 3);
    if (carte.terrain[sy * largeur + sx] !== PG.T.desert) continue;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (PG.rng.chance(0.7)) carte.sablesMouvants.add((sy + dy) * largeur + (sx + dx));
  }

  /* Volcans d'origine : quelques sommets deviennent volcans avec lave */
  const nbVolcans = Math.max(1, Math.round(Math.max(largeur, hauteur) / 180));
  for (let i = 0; i < nbVolcans; i++) {
    const vx = rng.int(largeur * 0.1, largeur * 0.9), vy = rng.int(hauteur * 0.1, hauteur * 0.9);
    if (carte.terrain[carte.idx(vx, vy)] === PG.T.montagne) {
      carte.peindreDisque(vx, vy, 2, PG.T.volcan);
      carte.peindreDisque(vx, vy, 1, PG.T.lave);
    }
  }
  /* Rivières : descente d'altitude depuis des points hauts vers la mer */
  const nbRivieres = Math.round(Math.max(largeur, hauteur) / 40);
  for (let i = 0; i < nbRivieres; i++) PG.tracerRiviere(carte, rng);
  return carte;
};

/* Trace une rivière : part d'un point d'altitude et descend jusqu'à l'eau */
PG.tracerRiviere = function (carte, rng) {
  let x = rng.int(0, carte.l), y = rng.int(0, carte.h);
  if (carte.alt(x, y) < 0.55) return;
  for (let pas = 0; pas < carte.l * 2; pas++) {
    if (PG.TERRAINS[carte.terrain[carte.idx(x, y)]].eau) break;
    carte.placer(x, y, PG.T.eau, 0.38, carte.temp[carte.idx(x, y)] / 255, 0.9);
    /* choisit le voisin le plus bas */
    let bx = x, by = y, ba = carte.alt(x, y);
    for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const nx2 = (x + dx + carte.l) % carte.l, ny2 = (y + dy + carte.h) % carte.h;
      if (carte.alt(nx2, ny2) < ba) { ba = carte.alt(nx2, ny2); bx = nx2; by = ny2; }
    }
    if (bx === x && by === y) { /* cuvette : creuse un peu puis stoppe */
      carte.placer(x, y, PG.T.eau, 0.38, carte.temp[carte.idx(x, y)] / 255, 0.9);
      break;
    }
    x = bx; y = by;
  }
};
