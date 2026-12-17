/* ============================================================
   PixelGod — Créatures
   Chaque créature est une entité individuelle : nom, âge, sexe,
   niveau, équipement, traits, royaume/village, état (errance,
   chasse, fuite, combat, retour au village).
   L'IA est simple mais data-driven : tout vient de species.js,
   relations.js et settings.js.
   ============================================================ */
window.PG = window.PG || {};

PG.TRAITS = ['cupide','courageux','lâche','pacifique','belliqueux','curieux','pieux','loyal'];

/* Crée une créature de l'espèce donnée au point (x, y) */
PG.creerCreature = function (monde, especeId, x, y, opts = {}) {
  const esp = PG.especeParId(especeId);
  if (!esp) return null;
  const c = {
    id: monde.nouvelleId(),
    esp: especeId,
    x: x + 0.5, y: y + 0.5,
    pv: opts.pv ?? esp.pv, pvMax: opts.pv ?? esp.pv,
    atk: opts.atk ?? esp.atk, def: opts.def ?? esp.def,
    vit: opts.vit ?? esp.vit, fert: opts.fert ?? esp.fert,
    age: opts.age ?? 0, sexe: opts.sexe ?? (PG.rng.chance(0.5) ? 'M' : 'F'),
    nom: opts.nom ?? PG.nomCreature(especeId),
    xp: 0, niveau: 1,
    arme: opts.arme ?? null,
    traits: opts.traits ?? (() => {
      const t = [];
      const n = PG.rng.int(1, 2);
      for (let i = 0; i < n; i++) { const tr = PG.rng.choix(PG.TRAITS); if (!t.includes(tr)) t.push(tr); }
      return t;
    })(),
    royaume: opts.royaume ?? -1, village: opts.village ?? -1,
    etat: 'errance', cible: null, cx: 0, cy: 0, /* destination */
    cooldown: 0, fige: false, hero: false, malade: false, reserve: 1
  };
  /* taille individuelle (géants, pygmées) : stats proportionnelles */
  if (opts.taille && opts.taille !== 1) {
    const t = PG.clamp(opts.taille, 0.2, 20);
    c.taillePerso = t;
    c.pv = c.pvMax = Math.max(1, Math.round((opts.pv ?? esp.pv) * Math.pow(t, 1.5)));
    c.atk = Math.max(1, Math.round((opts.atk ?? esp.atk) * t));
    c.vit = +((opts.vit ?? esp.vit) / Math.sqrt(t)).toFixed(2);
  }
  monde.creatures.push(c);
  return c;
};

PG.especeParId = (id) => PG.DATA.especes.find(e => e.id === id);

/* Le sprite affiché dépend de l'équipement */
PG.aUneArme = (c) => c.arme && c.arme !== 'armure';

/* Relations entre deux espèces (-100..+100) */
PG.relation = function (a, b) {
  if (a === b) return 60;
  const R = PG.DATA.relations;
  const cle = a < b ? a + '|' + b : b + '|' + a;
  if (R.paires[cle] !== undefined) return R.paires[cle];
  const ea = PG.especeParId(a), eb = PG.especeParId(b);
  if (!ea || !eb) return 0;
  const type = ea.type === 'civilise' && eb.type === 'civilise' ? 'civilise|civilise'
    : ea.type === 'sauvage' && eb.type === 'sauvage' ? 'sauvage|sauvage' : 'civilise|sauvage';
  return R.defauts[type] ?? 0;
};

/* L'espèce a-t-elle cette immunité ? */
PG.estImmune = function (c, quoi) {
  const esp = PG.especeParId(c.esp);
  return esp && esp.immunites.includes(quoi);
};

/* Puissance d'attaque effective (arme + niveau) */
PG.attaqueEffective = function (c) {
  let a = c.atk + c.niveau * 2;
  if (c.arme && PG.ARMES[c.arme]) a += PG.ARMES[c.arme].atk;
  if (c.hero) a *= 2;
  return a;
};
PG.defenseEffective = function (c) {
  let d = c.def + (c.niveau >> 1);
  if (c.arme === 'armure') d += PG.ARMES.armure.def;
  if (c.hero) d *= 1.5;
  return d;
};
PG.porteeEffective = function (c) {
  if (c.arme && PG.ARMES[c.arme] && PG.ARMES[c.arme].portee > 0) return PG.ARMES[c.arme].portee;
  return PG.especeParId(c.esp)?.portee ?? 1;
};

/* Inflige des dégâts ; gère la mort et l'infection zombie */
PG.blesser = function (monde, c, degats, source) {
  if (c.fige) return;
  c.pv -= degats;
  if (c.pv <= 0) {
    /* mort par morsure de zombie → le cadavre se relève */
    if (source === 'zombie' && c.esp !== 'zombie') {
      c.pv = PG.especeParId('zombie').pv;
      c.esp = 'zombie'; c.royaume = -1; c.village = -1; c.arme = null;
      c.nom = 'Zombie ' + c.nom; c.pvMax = c.pv; c.malade = false;
      return;
    }
    monde.stats.morts++;
    monde.retirerCreature(c);
  }
};

/* Fait gagner de l'expérience (montée de niveau) */
PG.donnerXp = function (c, n) {
  c.xp += n;
  const seuil = c.niveau * 25;
  if (c.xp >= seuil) { c.xp -= seuil; c.niveau++; c.pvMax += 6; c.pv = c.pvMax; }
};

/* Cherche l'ennemi le plus proche dans un rayon */
PG.trouverEnnemi = function (monde, c, rayon) {
  const r2 = rayon * rayon;
  let meilleur = null, bd = Infinity;
  for (const o of monde.creatures) {
    if (o === c || o.fige) continue;
    const rel = PG.relation(c.esp, o.esp);
    /* guerre entre royaumes = ennemis aussi */
    const guerreRoyaumes = c.royaume >= 0 && o.royaume >= 0 && c.royaume !== o.royaume &&
      PG.sontEnGuerre(monde, c.royaume, o.royaume);
    const seuil = guerreRoyaumes ? -10 : -40;
    if (rel > seuil && !guerreRoyaumes) continue;
    /* les monstres n'attaquent les civilisés qu'une fraction du temps,
       contrôlée par le paramètre "agressivité des monstres" */
    if (rel < -40 && PG.especeParId(c.esp).type === 'sauvage' &&
        PG.especeParId(o.esp).type === 'civilise' &&
        !PG.rng.chance(PG.clamp(PG.parametres.agressiviteMonstres, 0.05, 3) / 3)) continue;
    const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
    if (d < r2 && d < bd) { bd = d; meilleur = o; }
  }
  return meilleur;
};

/* Peut la créature marcher sur cette tile ? */
PG.tileMarchable = function (monde, x, y) {
  const carte = monde.carte;
  if (!carte.dans(x, y)) return false;
  const i = carte.idx(x, y);
  const def = PG.TERRAINS[carte.terrain[i]];
  if (def.marchable) return true;
  /* eau gelée par le froid : la glace est marchable */
  if (def.eau && (carte.temp[i] / 255 + (monde.tempModif * 0.5)) < 0.18) return true;
  return false;
};

/* Déplacement avec évitement basique de l'eau pour les terrestres */
PG.deplacerVers = function (monde, c, tx, ty, dt) {
  const dx = tx - c.x, dy = ty - c.y;
  const d = Math.hypot(dx, dy);
  if (d < 0.1) return true;
  const esp = PG.especeParId(c.esp);
  const aquatique = esp.habitats.every(h => PG.TERRAINS[PG.TERRAIN_PAR_ID[h]].eau);
  let nx = c.x + (dx / d) * c.vit * dt;
  let ny = c.y + (dy / d) * c.vit * dt;
  const carte = monde.carte;
  const tx2 = nx | 0, ty2 = ny | 0;
  if (!aquatique && !PG.TERRAINS[carte.terrain[carte.idx(
      PG.clamp(tx2, 0, carte.l - 1), PG.clamp(ty2, 0, carte.h - 1))]].marchable) {
    /* contourne : essaye les axes séparément */
    if (PG.TERRAINS[carte.terrain[carte.idx(PG.clamp(nx | 0, 0, carte.l - 1), c.y | 0)]].marchable) ny = c.y;
    else if (PG.TERRAINS[carte.terrain[carte.idx(c.x | 0, PG.clamp(ny | 0, 0, carte.h - 1))]].marchable) nx = c.x;
    else { /* recule un peu */
      nx = c.x - (dx / d) * c.vit * dt * 0.5;
      ny = c.y - (dy / d) * c.vit * dt * 0.5;
    }
  }
  c.x = PG.clamp(nx, 0, carte.l - 0.01);
  c.y = PG.clamp(ny, 0, carte.h - 0.01);
  return d < 1;
};

/* Pas de simulation d'une créature */
PG.pasCreature = function (monde, c, dt = 1) {
  if (c.fige) return;
  const esp = PG.especeParId(c.esp);
  const P = PG.parametres;

  /* Vieillissement et mort naturelle */
  if (P.vieillissement && !esp.immunites.includes('vieillissement')) {
    c.age += dt / monde.ticksParAn;
    const vieMax = esp.vie * (c.hero ? 3 : 1);
    if (c.age > vieMax) { monde.stats.morts++; monde.retirerCreature(c); return; }
  }
  /* Maladie : dégâts lents et contamination */
  if (c.malade && !PG.estImmune(c, 'maladie')) {
    PG.blesser(monde, c, 0.35 * P.mortalite, 'maladie');
    if (!monde.creatures.includes(c)) return;
    if (PG.rng.chance(0.01)) {
      const v = PG.trouverEnnemi(monde, c, 0); /* pas un ennemi : un voisin */
      for (const o of monde.creatures) {
        if (o !== c && !o.malade && !PG.estImmune(o, 'maladie') &&
            (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < 9 && PG.rng.chance(0.3)) { o.malade = true; break; }
      }
    }
  }
  /* Faim */
  if (P.faim) {
    c.reserve -= 0.004;
    const t = monde.carte.terrain[monde.carte.idx(c.x | 0, c.y | 0)];
    const defT = PG.TERRAINS[t];
    if (esp.regime !== 'carnivore' && c.reserve < 0.5 && defT.fertile > 0.4) {
      c.reserve = Math.min(1, c.reserve + 0.02 * defT.fertile); /* broute */
    }
    if (c.reserve <= 0) { PG.blesser(monde, c, 0.3 * P.mortalite, 'faim'); if (!monde.creatures.includes(c)) return; }
  }
  if (c.cooldown > 0) c.cooldown--;
  const feuIdx = monde.carte.idx(c.x | 0, c.y | 0);

  /* Combat si une cible est à portée */
  if (c.cible && !monde.creatures.includes(c.cible)) c.cible = null;
  if (!c.cible && c.cooldown <= 0) c.cible = PG.trouverEnnemi(monde, c, 8);
  if (c.cible) {
    const o = c.cible;
    const d = Math.hypot(o.x - c.x, o.y - c.y);
    const portee = PG.porteeEffective(c);
    if (d <= portee + 0.3) {
      if (c.cooldown <= 0) {
        c.cooldown = 12;
        const rel = PG.relation(c.esp, o.esp);
        if (c.esp === 'zombie') PG.blesser(monde, o, PG.attaqueEffective(c), 'zombie');
        else PG.blesser(monde, o, Math.max(1, PG.attaqueEffective(c) - PG.defenseEffective(o) * 0.6), 'combat');
        if (!monde.creatures.includes(o)) { PG.donnerXp(c, 6); c.cible = null; }
        else if (PG.relation(o.esp, c.esp) < -40 || PG.sontEnGuerre(monde, o.royaume, c.royaume)) {
          /* riposte */
          PG.blesser(monde, c, Math.max(1, PG.attaqueEffective(o) - PG.defenseEffective(c) * 0.6), 'combat');
        }
      }
      return;
    }
    /* poursuite ou fuite selon le rapport de force et le courage */
    const fuite = c.traits.includes('lâche') && c.pv < c.pvMax * 0.4;
    if (fuite) { PG.deplacerVers(monde, c, c.x * 2 - o.x, c.y * 2 - o.y, dt); c.etat = 'fuite'; return; }
    PG.deplacerVers(monde, c, o.x, o.y, dt);
    c.etat = 'combat';
    return;
  }

  /* Carnivore affamé : chasse le plus proche proie comestible */
  if (P.faim && esp.regime === 'carnivore' && c.reserve < 0.5) {
    const proie = PG.trouverProie(monde, c, 12);
    if (proie) { PG.deplacerVers(monde, c, proie.x, proie.y, dt); c.etat = 'chasse';
      if (Math.hypot(proie.x - c.x, proie.y - c.y) < 1.2) { c.reserve = 1; PG.donnerXp(c, 3); }
      return; }
  }

  /* Citoyen : vit autour de son village, rapporte des ressources */
  if (c.royaume >= 0 && c.village >= 0) {
    const v = monde.village(c.village);
    if (!v) { c.village = -1; c.royaume = -1; }
    else {
      const d = Math.hypot(v.x - c.x, v.y - c.y);
      if (d > v.rayon + 6) { PG.deplacerVers(monde, c, v.x, v.y, dt); c.etat = 'retour'; return; }
      if (PG.rng.chance(0.02)) { /* rapporte du bois/nourriture */
        v.ressources.bois += 0.4; v.ressources.nourriture += 0.6;
        c.etat = 'travail';
      }
    }
  }

  /* Reproduction : deux adultes de même espèce proches */
  if (P.reproduction && monde.creatures.length < P.popMax && c.age > esp.vie * 0.15) {
    if (PG.rng.chance(c.fert * 0.01 * P.natalite)) {
      for (const o of monde.creatures) {
        if (o !== c && o.esp === c.esp && o.age > esp.vie * 0.15 &&
            (o.x - c.x) ** 2 + (o.y - c.y) ** 2 < 16) {
          const bebe = PG.creerCreature(monde, c.esp, c.x | 0, c.y | 0, { age: 0 });
          if (bebe) {
            monde.stats.naissances++;
            bebe.royaume = c.royaume; bebe.village = c.village;
            /* enfants mixtes entre espèces ennemies : malus */
            if (PG.relation(c.esp, o.esp) < -70) bebe.pvMax = Math.round(bebe.pvMax * 0.7);
            if (PG.relation(c.esp, o.esp) > 40 && c.royaume >= 0 && o.royaume >= 0 &&
                c.royaume !== o.royaume) {
              /* espèces alliées : peuvent cohabiter — rejoins le village du voisin */
              if (PG.rng.chance(0.5)) { bebe.royaume = o.royaume; bebe.village = o.village; }
            }
          }
          break;
        }
      }
    }
  }

  /* Errance aléatoire ; les civilisés fondent parfois des villages */
  c.etat = 'errance';
  /* Assaut en cours : rejoindre le village ennemi et le frapper */
  if (c.villageAssaut >= 0) {
    const v = monde.village(c.villageAssaut);
    if (!v || !PG.sontEnGuerre(monde, c.royaume, v.royaume)) c.villageAssaut = -1;
    else {
      PG.deplacerVers(monde, c, v.x, v.y, dt);
      c.etat = 'guerre';
      if (Math.hypot(v.x - c.x, v.y - c.y) < 2.5) PG.assautVillage(monde, c, v);
      return;
    }
  }
  if (PG.rng.chance(0.03) || (c.cx === 0 && c.cy === 0)) {
    c.cx = PG.clamp(c.x + PG.rng.int(-8, 8), 0, monde.carte.l - 1);
    c.cy = PG.clamp(c.y + PG.rng.int(-8, 8), 0, monde.carte.h - 1);
  }
  PG.deplacerVers(monde, c, c.cx, c.cy, dt);

  /* Fondation spontanée de village par un civilisé équipé */
  if (esp.type === 'civilise' && P.reproduction && monde.villages.length < 80 && PG.rng.chance(0.0004)) {
    PG.fonderVillage(monde, c);
  }
};

/* Cherche une proie comestible (régime carnivore) */
PG.trouverProie = function (monde, c, rayon) {
  const esp = PG.especeParId(c.esp);
  let meilleur = null, bd = rayon * rayon;
  for (const o of monde.creatures) {
    if (o === c) continue;
    if (esp.regime !== 'carnivore') break;
    /* ne chasse pas les espèces aimées (relation > 0) */
    if (PG.relation(c.esp, o.esp) > 0) continue;
    const d = (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
    if (d < bd) { bd = d; meilleur = o; }
  }
  return meilleur;
};
