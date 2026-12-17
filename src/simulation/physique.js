/* ============================================================
   PixelGod — Physique du terrain (réalisme)
   Toutes les passes sont BUDGÉTÉES : chaque pas de simulation ne
   traite qu'un échantillon aléatoire de tuiles, pour rester fluide
   même sur un monde 2048². Réglable dans Paramètres → Réalisme
   (intensité, vitesse, qualité) et désactivable preset par preset.

   Contenu :
   - Eau : niveau par tuile (carte.eau), écoulement vers le bas,
     remplissage des creux et des canaux creusés par le dieu,
     débordement (inondation), assèchement, évaporation (canicule),
     pluie, gel visible (froid), eau bouillante près de la lave.
   - Terre : érosion des pentes (la terre descend et se dépose),
     fertilité vivante (cendres volcaniques → sol riche, sol mort
     qui se régénère lentement).
   - Sable : angle de talus naturel — le sable glisse et remplit
     les trous ; sables mouvants rares dans les déserts.
   - Traces de pas dans le sable qui s'effacent.
   - Horloge jour/nuit (utilisée par le rendu).
   ============================================================ */
window.PG = window.PG || {};

PG.Physique = {
  /* Un pas de physique, appelé à chaque pas de simulation.
     Les budgets s'adaptent à la taille du monde et à la qualité. */
  pas(m) {
    const R = PG.parametres;
    const qualite = R.qualite === 'elevee' ? 2 : R.qualite === 'faible' ? 0.4 : 1;
    const aire = m.carte.l * m.carte.h;
    const base = Math.max(40, Math.round(aire * 0.0006)) * qualite;

    if (R.ecoulement > 0) this.pasEau(m, Math.round(base * R.ecoulement));
    if (R.erosion > 0) this.pasErosion(m, Math.round(base * 0.5 * R.erosion));
    this.pasSable(m, Math.round(base * 0.5));
    if (m.tick % 8 === 0) this.pasFertilite(m, Math.round(base * 0.25));
    this.pasEmpreintes(m);
    this.pasDangersEau(m);
  },

  /* ---------- EAU ---------- */
  /* L'océan est une source infinie : ses tuiles restent pleines.
     Les lacs, rivières et inondations ont une hauteur d'eau réelle
     (carte.eau) qui s'écoule vers les tuiles plus basses. */
  pasEau(m, essais) {
    const carte = m.carte, l = carte.l, h = carte.h;
    const merPx = carte.niveauMer * 255;
    const estMer = (i) => carte.altitude[i] < merPx - 6;
    const vent = (PG.parametres.vent ?? 1);

    for (let n = 0; n < essais; n++) {
      const x = (PG.rng.next() * l) | 0, y = (PG.rng.next() * h) | 0;
      const i = y * l + x;
      const t = carte.terrain[i];
      const def = PG.TERRAINS[t];
      if (!def.eau && carte.eau[i] === 0) continue;

      /* l'océan se maintient plein ; la profondeur vient de l'altitude */
      if (estMer(i)) {
        const prof = PG.clamp((merPx - carte.altitude[i]) / 70 + 0.35, 0.35, 1);
        const cible = Math.round(prof * 255);
        if (carte.eau[i] !== cible) { carte.eau[i] = cible; carte.marquerSale(x, y); }
        continue;
      }

      /* pluie : recharge douce des eaux intérieures */
      if (PG.parametres.meteo && PG.rng.chance(0.02 * vent)) {
        carte.eau[i] = Math.min(255, carte.eau[i] + 6);
        carte.marquerSale(x, y);
      }
      /* évaporation : canicule et petites étendues peu profondes */
      if (mondeChaud(m) && carte.eau[i] < 90 && PG.rng.chance(0.25)) {
        carte.eau[i] = Math.max(0, carte.eau[i] - 3);
        carte.marquerSale(x, y);
        if (carte.eau[i] === 0 && def.eau) secher(carte, x, y);
        continue;
      }

      /* écoulement : cherche le voisin le plus « bas » (sol + eau) */
      const niveauI = carte.altitude[i] + carte.eau[i];
      let bx = -1, by = -1, bn = niveauI;
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= l || ny >= h) continue;
        const j = ny * l + nx;
        const nj = carte.altitude[j] + carte.eau[j];
        if (nj < bn) { bn = nj; bx = nx; by = ny; }
      }
      if (bx < 0) continue; /* cuvette pleine : rien à faire */

      /* transfert : au plus la différence est grande, au plus ça coule */
      const diff = niveauI - bn;
      const debit = Math.min(carte.eau[i], Math.max(2, Math.round(diff * 0.4)));
      if (debit <= 0) continue;
      carte.eau[i] -= debit;
      const j = by * l + bx;
      carte.eau[j] = Math.min(255, carte.eau[j] + debit);
      carte.marquerSale(x, y); carte.marquerSale(bx, by);

      /* l'eau qui reçoit beaucoup inonde la terre ; l'eau qui disparaît assèche */
      const defJ = PG.TERRAINS[carte.terrain[j]];
      if (!defJ.eau && carte.eau[j] > 70) carte.peindre(bx, by, carte.eau[j] > 150 ? PG.T.eau : PG.T.marais);
      if (defJ.eau && carte.eau[j] === 0) secher(carte, bx, by);
      if (!def.eau && carte.eau[i] === 0) secher(carte, x, y);
    }
  },

  /* ---------- ÉROSION ---------- */
  /* La pluie et le ruissellement déplacent la terre des pentes fortes
     vers le bas : montagnes qui s'arrondissent, plaines alluviales. */
  pasErosion(m, essais) {
    const carte = m.carte, l = carte.l, h = carte.h;
    for (let n = 0; n < essais; n++) {
      const x = 1 + ((PG.rng.next() * (l - 2)) | 0);
      const y = 1 + ((PG.rng.next() * (h - 2)) | 0);
      const i = y * l + x;
      if (PG.TERRAINS[carte.terrain[i]].eau) continue;
      /* pente vers le voisin le plus bas */
      let bx = x, by = y, ba = carte.altitude[i];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const a = carte.altitude[(y + dy) * l + (x + dx)];
        if (a < ba) { ba = a; bx = x + dx; by = y + dy; }
      }
      if (bx === x) continue;
      const pente = carte.altitude[i] - ba;
      if (pente < 14) continue; /* pente trop douce : stable */
      /* la pluie accélère l'érosion */
      const pluie = PG.parametres.meteo && PG.rng.chance(0.3) ? 2 : 1;
      const qty = Math.min(pente >> 1, 3 * pluie);
      carte.altitude[i] -= qty;
      carte.altitude[by * l + bx] = Math.min(255, carte.altitude[by * l + bx] + qty);
      /* le sol érodé est moins fertile, le dépôt en est riche */
      carte.fert[i] = Math.max(0, carte.fert[i] - 2);
      carte.fert[by * l + bx] = Math.min(255, carte.fert[by * l + bx] + 2);
      carte.marquerSale(x, y); carte.marquerSale(bx, by);
      /* une montagne très érodée devient colline */
      if (carte.terrain[i] === PG.T.montagne && carte.altitude[i] < 200)
        carte.peindre(x, y, PG.T.colline);
    }
  },

  /* ---------- SABLE ---------- */
  /* Le sable se comporte comme un fluide épais : si la différence
     de hauteur avec un voisin dépasse l'angle de talus (~34°),
     une partie glisse et remplit le creux. */
  pasSable(m, essais) {
    const carte = m.carte, l = carte.l, h = carte.h;
    const talus = 16; /* ≈ 34° sur une tuile */
    for (let n = 0; n < essais; n++) {
      const x = 1 + ((PG.rng.next() * (l - 2)) | 0);
      const y = 1 + ((PG.rng.next() * (h - 2)) | 0);
      const i = y * l + x;
      const t = carte.terrain[i];
      if (t !== PG.T.sable && t !== PG.T.desert) continue;
      if (PG.TERRAINS[carte.terrain[i]].eau) continue;
      let bx = x, by = y, ba = carte.altitude[i];
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const a = carte.altitude[(y + dy) * l + (x + dx)];
        if (a < ba) { ba = a; bx = x + dx; by = y + dy; }
      }
      if (bx === x) continue;
      const diff = carte.altitude[i] - ba;
      if (diff <= talus) continue;
      const qty = Math.min((diff - talus) >> 1, 6);
      carte.altitude[i] -= qty;
      carte.altitude[by * l + bx] = Math.min(255, carte.altitude[by * l + bx] + qty);
      /* le sable enseveli transforme le sol reçu */
      if (PG.TERRAINS[carte.terrain[by * l + bx]].fertile > 0.5 && qty > 3)
        carte.peindre(bx, by, PG.T.sable);
      carte.marquerSale(x, y); carte.marquerSale(bx, by);
    }
  },

  /* ---------- FERTILITÉ ---------- */
  /* L'herbe repousse lentement ; les cendres volcaniques enrichissent
     les alentours ; l'érosion et le piétinement appauvrissent. */
  pasFertilite(m, essais) {
    const carte = m.carte, l = carte.l, h = carte.h;
    for (let n = 0; n < essais; n++) {
      const x = (PG.rng.next() * l) | 0, y = (PG.rng.next() * h) | 0;
      const i = y * l + x;
      const def = PG.TERRAINS[carte.terrain[i]];
      if (def.eau) continue;
      const cible = Math.round(def.fertile * 255);
      if (carte.fert[i] < cible) {
        carte.fert[i] = Math.min(cible, carte.fert[i] + 1 + (PG.rng.chance(0.1) ? 1 : 0));
        if (PG.TERRAINS[carte.terrain[i]].fertile > 0.3) carte.marquerSale(x, y);
      }
      /* cendres : la lave voisine rend le sol très fertile */
      if ((carte.terrain[i] === PG.T.lave || carte.terrain[i] === PG.T.volcan)) {
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = x + dx, ny = y + dy;
          if (carte.dans(nx, ny)) {
            const j = carte.idx(nx, ny);
            if (carte.fert[j] < 250) { carte.fert[j] = 255; carte.marquerSale(nx, ny); }
          }
        }
      }
    }
  },

  /* ---------- TRACES DE PAS ---------- */
  /* Les créatures laissent des traces sur le sable ; elles s'effacent
     avec le vent (durée limitée, liste plafonnée). */
  pasEmpreintes(m) {
    if (!PG.parametres.empreintes) return;
    const carte = m.carte;
    /* pose occasionnelle de traces */
    if (m.tick % 2 === 0) {
      for (let n = 0; n < 8; n++) {
        const c = m.creatures[(PG.rng.next() * m.creatures.length) | 0];
        if (!c) return;
        const x = c.x | 0, y = c.y | 0;
        const t = PG.TERRAINS[carte.terrain[carte.idx(x, y)]];
        if ((t.id === 'sable' || t.id === 'desert') && PG.rng.chance(0.5)) {
          m.empreintes.push({ i: carte.idx(x, y), t: m.tick });
          if (m.empreintes.length > 500) m.empreintes.shift();
        }
      }
    }
    /* le vent efface les vieilles traces */
    while (m.empreintes.length && m.tick - m.empreintes[0].t > 900) m.empreintes.shift();
  },

  /* ---------- DANGERS DE L'EAU ---------- */
  /* Eau bouillante près de la lave (dégâts), sables mouvants (on
     s'enfonce lentement), eau gelée (marchable mais glissante). */
  pasDangersEau(m) {
    const carte = m.carte;
    const mouvants = carte.sablesMouvants || m.sablesMouvants || new Set();
    /* sables mouvants : quelques créatures s'enfoncent */
    for (const c of m.creatures) {
      const i = carte.idx(c.x | 0, c.y | 0);
      if (mouvants.has(i) && PG.rng.chance(0.05)) {
        PG.blesser(m, c, 2, 'sable');
        c.vit = Math.max(0.2, (PG.especeParId(c.esp)?.vit ?? 1) * 0.3); /* ralentit */
        if (PG.rng.chance(0.02)) PG.notifier(`${c.nom} s'enfonce dans les sables mouvants !`);
      } else if (c.vit !== (PG.especeParId(c.esp)?.vit ?? 1) && PG.rng.chance(0.2)) {
        c.vit = PG.especeParId(c.esp)?.vit ?? 1; /* sorti : vitesse restaurée */
      }
      /* eau bouillante : tuile d'eau à côté de lave */
      const t = carte.terrain[i];
      if (PG.TERRAINS[t].eau && carte.eau[i] < 120) {
        let laveProche = false;
        for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
          const nx = (c.x | 0) + dx, ny = (c.y | 0) + dy;
          if (carte.dans(nx, ny) && carte.terrain[carte.idx(nx, ny)] === PG.T.lave) { laveProche = true; break; }
        }
        if (laveProche && !PG.estImmune(c, 'feu')) PG.blesser(m, c, 3, 'feu');
      }
    }
  }
};

/* La planète est-elle en période chaude (canicule) ? */
function mondeChaud(m) { return m.tempModif > 0.2; }

/* Une tuile d'eau asséchée redevient de la terre (selon fertilité) */
function secher(carte, x, y) {
  const i = carte.idx(x, y);
  carte.terrain[i] = carte.fert[i] > 120 ? PG.T.plaine : PG.T.sable;
  carte.marquerSale(x, y);
}

/* ---------- Horloge jour/nuit ---------- */
/* Renvoie l'heure du monde en 0..1 (0 = aube, 0.25 = midi,
   0.5 = crépuscule, 0.75 = minuit). */
PG.heureDuMonde = function (m) {
  const duree = Math.max(60, PG.parametres.dureeJour || 240);
  return (m.tick % duree) / duree;
};
