/* ============================================================
   PixelGod — Mode inspecteur
   Clic sur une créature, un village, un royaume ou une tuile :
   affiche sa fiche détaillée avec valeurs éditables en direct.
   ============================================================ */
window.PG = window.PG || {};

/* Créature la plus proche d'un point (rayon en tuiles), ou null.
   Utilisé par le clic direct : voir la fiche d'un personnage sans
   changer d'outil. */
PG.creaturePres = function (x, y, rayon = 0.9) {
  const m = PG.monde;
  if (!m || !m.creatures) return null;
  let meilleure = null, bd = rayon * rayon;
  for (const c of m.creatures) {
    const d = (c.x - x) ** 2 + (c.y - y) ** 2;
    if (d < bd) { bd = d; meilleure = c; }
  }
  return meilleure;
};

PG.inspecter = function (x, y) {
  const m = PG.monde;
  const carte = m.carte;
  if (!carte || !carte.dans(x, y)) return;
  /* 1. créature la plus proche (rayon 1.5 tuile) */
  let meilleure = null, bd = 2.25;
  for (const c of m.creatures) {
    const d = (c.x - x - 0.5) ** 2 + (c.y - y - 0.5) ** 2;
    if (d < bd) { bd = d; meilleure = c; }
  }
  if (meilleure) return PG.inspecterCreature(meilleure);
  /* 2. village (centre à ±2 tuiles) */
  for (const v of m.villages)
    if (Math.abs(v.x - x) <= 2 && Math.abs(v.y - y) <= 2) return PG.inspecterVillage(v);
  /* 3. royaume par le territoire */
  const id = carte.claim(x, y);
  if (id >= 0 && m.royaume(id)) return PG.inspecterRoyaume(m.royaume(id));
  /* 4. tuile */
  PG.inspecterTile(x, y);
};

/* Helpers de formulaire */
PG.champNombre = function (conteneur, label, valeur, onChange, pas = 1) {
  const l = document.createElement('label');
  l.className = 'champ';
  l.innerHTML = `<span>${label}</span>`;
  const inp = document.createElement('input');
  inp.type = 'number'; inp.step = pas; inp.value = Math.round(valeur * 100) / 100;
  inp.onchange = () => onChange(parseFloat(inp.value) || 0);
  l.appendChild(inp);
  conteneur.appendChild(l);
  return l;
};
PG.champTexte = function (conteneur, label, valeur, onChange) {
  const l = document.createElement('label');
  l.className = 'champ';
  l.innerHTML = `<span>${label}</span>`;
  const inp = document.createElement('input');
  inp.type = 'text'; inp.value = valeur;
  inp.onchange = () => onChange(inp.value);
  l.appendChild(inp);
  conteneur.appendChild(l);
};
PG.boutonAction = function (conteneur, label, onClick, classe = '') {
  const b = document.createElement('button');
  b.className = 'btn-action ' + classe;
  b.textContent = label;
  b.onclick = onClick;
  conteneur.appendChild(b);
};

/* Titre du panneau + réutilisation */
PG.titreInspecteur = function (html) {
  const p = document.getElementById('inspecteur');
  p.innerHTML = `<div class="insp-titre">${html}<button class="fermer" onclick="document.getElementById('inspecteur').innerHTML=''">✕</button></div>`;
  const corps = document.createElement('div');
  corps.className = 'insp-corps';
  p.appendChild(corps);
  p.classList.add('ouvert');
  return corps;
};

PG.inspecterCreature = function (c) {
  PG.selection = { type: 'creature', ref: c };
  const m = PG.monde;
  const esp = PG.especeParId(c.esp);
  const corps = PG.titreInspecteur(`${esp?.banniere || '🐾'} ${c.nom} — ${esp?.nom || c.esp} ${c.hero ? '★ HÉROS' : ''}`);
  const info = document.createElement('div');
  info.className = 'insp-info';
  const royaume = c.royaume >= 0 ? m.royaume(c.royaume) : null;
  info.innerHTML = `
    <div>Âge : ${c.age.toFixed(1)} an(s) / ${esp ? esp.vie : '?'} · Sexe : ${c.sexe}</div>
    <div>Niveau ${c.niveau} (${c.xp} XP) · État : ${c.etat}</div>
    <div>Arme : ${c.arme ? PG.ARMES[c.arme].nom : 'aucune'} · Traits : ${c.traits.join(', ') || '—'}</div>
    <div>Royaume : ${royaume ? royaume.nom : 'sans foyer'} · Régime : ${esp?.regime}</div>`;
  corps.appendChild(info);

  /* Stats modifiables en direct */
  PG.champNombre(corps, 'Points de vie', c.pv, v => { c.pv = v; c.pvMax = Math.max(c.pvMax, v); });
  PG.champNombre(corps, 'Attaque', c.atk, v => { c.atk = v; });
  PG.champNombre(corps, 'Défense', c.def, v => { c.def = v; });
  PG.champNombre(corps, 'Vitesse', c.vit, v => { c.vit = v; }, 0.1);
  PG.champNombre(corps, 'Fertilité', c.fert, v => { c.fert = PG.clamp(v, 0, 1); }, 0.05);

  /* Taille de l'individu (géant ↔ pygmée) : stats proportionnelles */
  const tailleActuelle = c.taillePerso ?? 1;
  const lTaille = document.createElement('label');
  lTaille.className = 'champ';
  lTaille.innerHTML = `<span>Taille (×) : <b id="val-taille-perso">${tailleActuelle.toFixed(1)}</b></span>`;
  const inpT = document.createElement('input');
  inpT.type = 'range'; inpT.min = 0.2; inpT.max = 10; inpT.step = 0.1; inpT.value = tailleActuelle;
  inpT.oninput = () => {
    const nv = PG.clamp(+inpT.value, 0.2, 10);
    lTaille.querySelector('b').textContent = nv.toFixed(1);
    const ratio = nv / (c.taillePerso || 1);
    c.pvMax = Math.max(1, Math.round(c.pvMax * Math.pow(ratio, 1.5)));
    c.pv = Math.min(c.pvMax, Math.max(1, Math.round(c.pv * Math.pow(ratio, 1.5))));
    c.atk = Math.max(1, Math.round(c.atk * ratio));
    c.vit = +(c.vit / Math.sqrt(ratio)).toFixed(2);
    c.taillePerso = nv;
  };
  lTaille.appendChild(inpT);
  corps.appendChild(lTaille);

  /* Actions divines sur l'individu */
  const gr = document.createElement('div');
  gr.className = 'grille-actions';
  PG.boutonAction(gr, '★ Rendre héros', () => { PG.promouvoirHero(c); PG.inspecterCreature(c); }, 'or');
  PG.boutonAction(gr, '↓ Affaiblir', () => { c.pvMax = Math.max(10, Math.round(c.pvMax * 0.5)); c.pv = c.pvMax; c.atk = Math.max(1, Math.round(c.atk * 0.5)); c.hero = false; c.niveau = 1; PG.inspecterCreature(c); });
  PG.boutonAction(gr, '👶 Enfant', () => { c.age = 0; c.niveau = 1; PG.inspecterCreature(c); });
  PG.boutonAction(gr, c.fige ? '▶ Libérer' : '⏸ Figer', () => { c.fige = !c.fige; PG.inspecterCreature(c); });
  PG.boutonAction(gr, '🎯 Téléporter', () => {
    PG.teleportEnCours = c;
    PG.notifier('Cliquez la destination de téléportation…');
  }, 'avert');
  PG.boutonAction(gr, '⧉ Cloner', () => {
    const n = PG.creerCreature(m, c.esp, (c.x | 0) + 1, c.y, { arme: c.arme });
    if (n) { Object.assign(n, { atk: c.atk, def: c.def, vit: c.vit, pv: c.pv, pvMax: c.pvMax, nom: c.nom + ' II', royaume: c.royaume, village: c.village }); }
  });
  PG.boutonAction(gr, '🗡️ Donner une arme', () => { c.arme = PG.rng.choix(Object.keys(PG.ARMES).filter(a => a !== 'armure')); PG.inspecterCreature(c); });
  PG.boutonAction(gr, '✖ Supprimer', () => { PG.monde.retirerCreature(c); document.getElementById('inspecteur').innerHTML = ''; }, 'rouge');
  corps.appendChild(gr);
};

/* Téléportation : le prochain clic déplace la créature sélectionnée */
PG.teleportEnCours = null;

PG.inspecterVillage = function (v) {
  PG.selection = { type: 'village', ref: v };
  const m = PG.monde;
  const r = m.royaume(v.royaume);
  const pop = m.creatures.filter(c => c.village === v.id).length;
  const niveaux = ['cabane', 'hameau', 'ville', 'cité (murs)'];
  const corps = PG.titreInspecteur(`🏘️ ${v.nom} — ${r ? r.nom : '?'}`);
  const info = document.createElement('div');
  info.className = 'insp-info';
  info.innerHTML = `
    <div>Niveau : ${v.niveau} (${niveaux[v.niveau - 1]}) · Habitants : ${pop}</div>
    <div>Bâtiments : ${v.batiments.length} · Territoire : rayon ${v.rayon}</div>
    <div>Nourriture ${v.ressources.nourriture.toFixed(0)} · Bois ${v.ressources.bois.toFixed(0)}
         · Pierre ${v.ressources.pierre.toFixed(0)} · Or ${v.ressources.or.toFixed(0)}</div>`;
  corps.appendChild(info);
  const gr = document.createElement('div');
  gr.className = 'grille-actions';
  for (const res of ['nourriture', 'bois', 'pierre', 'or'])
    PG.champNombre(corps, res[0].toUpperCase() + res.slice(1), v.ressources[res], val => { v.ressources[res] = val; }, 10);
  PG.boutonAction(gr, '⬆ Améliorer', () => { v.niveau = Math.min(4, v.niveau + 1); v.rayon = 4 + v.niveau * 2; PG.reclamerZone(m, v); PG.inspecterVillage(v); });
  PG.boutonAction(gr, '🔥 Détruire', () => { PG.detruireVillage(m, v); document.getElementById('inspecteur').innerHTML = ''; }, 'rouge');
  corps.appendChild(gr);
};

PG.inspecterRoyaume = function (r) {
  PG.selection = { type: 'royaume', ref: r };
  const m = PG.monde;
  const pop = m.creatures.filter(c => c.royaume === r.id).length;
  const villages = m.villages.filter(v => v.royaume === r.id).length;
  const corps = PG.titreInspecteur(`${r.banniere} ${r.nom} <span class="pastille" style="background:${r.couleur}"></span>`);
  const info = document.createElement('div');
  info.className = 'insp-info';
  const roi = r.roi >= 0 ? m.creature(r.roi) : null;
  const guerres = r.guerres.map(id => m.royaume(id)?.nom).filter(Boolean).join(', ');
  info.innerHTML = `
    <div>Espèce : ${PG.especeParId(r.espece)?.nom} · Population : ${pop} · Villages : ${villages}</div>
    <div>Roi : ${roi ? roi.nom : '—'} ${r.cupide ? '(cupide)' : ''}</div>
    <div>${r.culture} · ${r.religion} · ${r.langue}</div>
    <div>En guerre contre : ${guerres || 'personne'}</div>`;
  corps.appendChild(info);
  PG.champTexte(corps, 'Nom du royaume', r.nom, v => { r.nom = v; });
  PG.champTexte(corps, 'Bannière (emoji)', r.banniere, v => { r.banniere = v; });
  PG.champTexte(corps, 'Couleur (hex)', r.couleur, v => { r.couleur = v; PG.Rendu._claimsSale = true; });
  PG.champTexte(corps, 'Culture', r.culture, v => { r.culture = v; });
  PG.champTexte(corps, 'Religion', r.religion, v => { r.religion = v; });
  PG.champTexte(corps, 'Langue', r.langue, v => { r.langue = v; });
  const gr = document.createElement('div');
  gr.className = 'grille-actions';
  PG.boutonAction(gr, '👑 Élire un héros', () => PG.EVENEMENTS_DIVINS.elireHero(m, r.id));
  PG.boutonAction(gr, '✨ Bénir', () => PG.EVENEMENTS_DIVINS.benir(m, r.id), 'or');
  PG.boutonAction(gr, '💀 Maudire', () => PG.EVENEMENTS_DIVINS.maudire(m, r.id), 'rouge');
  corps.appendChild(gr);
};

PG.inspecterTile = function (x, y) {
  PG.selection = { type: 'tile', x, y };
  const carte = PG.monde.carte;
  const i = carte.idx(x, y);
  const t = PG.TERRAINS[carte.terrain[i]];
  const claim = carte.claim(x, y);
  const corps = PG.titreInspecteur(`🧭 Tuile (${x}, ${y})`);
  corps.innerHTML = `
    <div class="insp-info">
      <div>Terrain : <b>${t.nom}</b></div>
      <div>Fertilité ${t.fertile} · Température ${(carte.temp[i] / 255).toFixed(2)}
           · Humidité ${(carte.humid[i] / 255).toFixed(2)}</div>
      <div>Altitude ${(carte.altitude[i] / 255).toFixed(2)} · Danger ${t.danger}</div>
      <div>Royaume : ${claim >= 0 ? (PG.monde.royaume(claim)?.nom || '?') : 'terra nullius'}</div>
      <div>En feu : ${PG.monde.feu.has(i) ? 'oui' : 'non'}</div>
    </div>`;
};
