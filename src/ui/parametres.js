/* ============================================================
   PixelGod — Panneau de paramètres et gestion des mondes
   - Paramètres de simulation (curseurs, interrupteurs)
   - Événements automatiques (activables, fréquence réglable)
   - Création d'un nouveau monde (taille, paramètres, graine)
   - Agrandissement du monde en cours de partie
   - Sauvegarde / chargement localStorage + export/import fichier
   ============================================================ */
window.PG = window.PG || {};

PG.ouvrirParametres = function () {
  const P = PG.parametres;
  const m = document.getElementById('modale-parametres');
  const corps = m.querySelector('.corps');
  corps.innerHTML = '';
  m.classList.add('ouvert');

  const slider = (label, cle, min, max, pas) => {
    const l = document.createElement('label');
    l.className = 'champ';
    l.innerHTML = `<span>${label} : <b id="val-${cle}">${P[cle]}</b></span>`;
    const inp = document.createElement('input');
    inp.type = 'range'; inp.min = min; inp.max = max; inp.step = pas; inp.value = P[cle];
    inp.oninput = () => { P[cle] = +inp.value; l.querySelector('b').textContent = inp.value; };
    l.appendChild(inp);
    corps.appendChild(l);
  };
  const bascule = (label, cle) => {
    const l = document.createElement('label');
    l.className = 'champ bascule';
    l.innerHTML = `<span>${label}</span>`;
    const inp = document.createElement('input');
    inp.type = 'checkbox'; inp.checked = !!P[cle];
    inp.onchange = () => { P[cle] = inp.checked; };
    l.appendChild(inp);
    corps.appendChild(l);
  };

  corps.insertAdjacentHTML('beforeend', '<h3>Simulation</h3>');
  slider('Fréquence des désastres', 'frequenceDesastres', 0.25, 4, 0.25);
  slider('Agressivité des monstres', 'agressiviteMonstres', 0, 3, 0.25);
  slider('Natalité', 'natalite', 0, 3, 0.25);
  slider('Mortalité', 'mortalite', 0, 3, 0.25);
  slider('Générosité des récoltes', 'generosite', 0, 3, 0.25);
  slider('Taille max des armées', 'armeeMax', 5, 200, 5);
  slider('Population max du monde', 'popMax', 200, 8000, 100);
  corps.insertAdjacentHTML('beforeend', '<h3>Règles activables</h3>');
  bascule('Faim', 'faim'); bascule('Vieillissement', 'vieillissement');
  bascule('Reproduction', 'reproduction'); bascule('Météo (pluie)', 'meteo');
  bascule('Frontières des royaumes', 'frontieres');
  bascule('Sprites détaillés', 'spritesDetailles');
  bascule('Grille de tuiles', 'grille');

  /* ---------- Réalisme ---------- */
  corps.insertAdjacentHTML('beforeend', '<h3>Réalisme</h3>');
  /* presets : un clic configure tout le groupe */
  const presets = {
    'Style d\u2019origine': { vagues: 0, erosion: 0, ecoulement: 0, vent: 0, jourNuit: false, empreintes: false, tailleCreatures: 1, qualite: 'faible' },
    'Réaliste': { vagues: 1, erosion: 1, ecoulement: 1, vent: 1, jourNuit: true, dureeJour: 240, empreintes: true, tailleCreatures: 1, qualite: 'moyenne' },
    'Ultra réaliste': { vagues: 2, erosion: 3, ecoulement: 2, vent: 2, jourNuit: true, dureeJour: 120, empreintes: true, tailleCreatures: 1, qualite: 'elevee' }
  };
  const grP = document.createElement('div');
  grP.className = 'grille-actions';
  for (const [nom, vals] of Object.entries(presets)) {
    PG.boutonAction(grP, nom, () => {
      Object.assign(P, vals);
      if (vals.qualite) P.qualite = vals.qualite;
      PG.ouvrirParametres(); /* rouvre pour rafraîchir tous les champs */
      PG.notifier('Preset « ' + nom + ' » appliqué.');
    }, 'or');
  }
  corps.appendChild(grP);
  const select = (label, cle, options) => {
    const l = document.createElement('label');
    l.className = 'champ';
    l.innerHTML = `<span>${label}</span>`;
    const s = document.createElement('select');
    for (const [v, n] of options) {
      const op = document.createElement('option');
      op.value = v; op.textContent = n;
      s.appendChild(op);
    }
    s.value = P[cle];
    s.onchange = () => { P[cle] = s.value; };
    l.appendChild(s);
    corps.appendChild(l);
  };
  select('Qualité visuelle', 'qualite', [['faible', 'Faible (plus rapide)'], ['moyenne', 'Moyenne'], ['elevee', 'Élevée (plus d\u2019effets)']]);
  slider('Vagues et mousse', 'vagues', 0, 2, 0.5);
  slider('Érosion des pentes', 'erosion', 0, 3, 0.5);
  slider('Écoulement de l\u2019eau', 'ecoulement', 0, 3, 0.5);
  slider('Force du vent', 'vent', 0, 2, 0.5);
  slider('Durée du jour (pas)', 'dureeJour', 60, 600, 20);
  slider('Taille globale des créatures (×)', 'tailleCreatures', 0.5, 5, 0.1);
  bascule('Cycle jour/nuit', 'jourNuit');
  bascule('Traces de pas dans le sable', 'empreintes');

  corps.insertAdjacentHTML('beforeend', '<h3>Événements automatiques</h3>');
  for (const def of PG.DATA.evenements) {
    const conf = P.evenementsAuto[def.id] || (P.evenementsAuto[def.id] = { actif: def.actif, frequence: def.frequence });
    const l = document.createElement('label');
    l.className = 'champ bascule';
    l.innerHTML = `<span>${def.nom}</span>`;
    const cb = document.createElement('input');
    cb.type = 'checkbox'; cb.checked = conf.actif;
    cb.onchange = () => { conf.actif = cb.checked; };
    const fr = document.createElement('input');
    fr.type = 'number'; fr.min = 1; fr.max = 200; fr.value = conf.frequence; fr.title = 'Fréquence (années)';
    fr.className = 'mini-nombre';
    fr.onchange = () => { conf.frequence = Math.max(1, +fr.value || 10); };
    l.appendChild(cb); l.appendChild(fr);
    corps.appendChild(l);
  }

  corps.insertAdjacentHTML('beforeend', '<h3>Mondes</h3>');
  const gr = document.createElement('div');
  gr.className = 'grille-actions';
  PG.boutonAction(gr, '🌍 Nouveau monde', () => { m.classList.remove('ouvert'); PG.ouvrirCreationMonde(); });
  PG.boutonAction(gr, '➕ Agrandir le monde', () => PG.agrandirMonde());
  PG.boutonAction(gr, '💾 Sauvegarder', () => {
    const r = PG.sauvegarder(PG.monde);
    PG.notifier(r.ok ? `Monde sauvegardé (${(r.taille / 1024).toFixed(0)} Ko).` : 'Échec de la sauvegarde : ' + r.erreur);
  });
  PG.boutonAction(gr, '📂 Charger', () => {
    const monde = PG.charger();
    if (monde) { PG.chargerMonde(monde); m.classList.remove('ouvert'); PG.notifier('Monde chargé.'); }
    else PG.notifier('Aucune sauvegarde trouvée.');
  });
  PG.boutonAction(gr, '⬇️ Exporter (fichier)', () => PG.exporterFichier(PG.monde));
  PG.boutonAction(gr, '⬆️ Importer (fichier)', async () => {
    const monde = await PG.importerFichier();
    if (monde) { PG.chargerMonde(monde); m.classList.remove('ouvert'); PG.notifier('Monde importé.'); }
    else PG.notifier('Import impossible.');
  });
  corps.appendChild(gr);
};

/* ---------- Création d'un monde ---------- */
PG.ouvrirCreationMonde = function () {
  const m = document.getElementById('modale-creation');
  m.classList.add('ouvert');
  const corps = m.querySelector('.corps');
  corps.innerHTML = `
    <h3>Créer un monde</h3>
    <label class="champ"><span>Taille</span>
      <select id="cre-taille">
        <option value="512">Petit (512×512)</option>
        <option value="1024" selected>Moyen (1024×1024)</option>
        <option value="1536">Grand (1536×1536)</option>
        <option value="2048">Immense (2048×2048)</option>
        <option value="perso">Taille personnalisée…</option>
      </select></label>
    <label class="champ" id="ligne-perso" style="display:none"><span>Largeur × hauteur</span>
      <input type="number" id="cre-l" value="768" min="64" max="4096" style="width:90px">
      × <input type="number" id="cre-h" value="768" min="64" max="4096" style="width:90px"></label>
    <label class="champ"><span>Niveau de la mer</span><input type="range" id="cre-mer" min="5" max="90" value="42"></label>
    <label class="champ"><span>Quantité d'îles</span><input type="range" id="cre-iles" min="0" max="100" value="50"></label>
    <label class="champ"><span>Agressivité des montagnes</span><input type="range" id="cre-mont" min="0" max="100" value="50"></label>
    <label class="champ"><span>Humidité globale</span><input type="range" id="cre-hum" min="0" max="100" value="50"></label>
    <label class="champ"><span>Température globale</span><input type="range" id="cre-temp" min="0" max="100" value="50"></label>
    <label class="champ"><span>Graine (aléatoire si vide)</span><input type="text" id="cre-graine" placeholder="ex. atlantis-42"></label>
    <div class="grille-actions">
      <button class="btn-action or" id="cre-go">✨ Créer le monde</button>
      <button class="btn-action" id="cre-annuler">Annuler</button>
    </div>
    <p class="indice">La graine permet de régénérer exactement le même monde.</p>`;
  corps.querySelector('#cre-taille').onchange = (e) => {
    corps.querySelector('#ligne-perso').style.display = e.target.value === 'perso' ? '' : 'none';
  };
  corps.querySelector('#cre-annuler').onclick = () => m.classList.remove('ouvert');
  corps.querySelector('#cre-go').onclick = () => {
    const val = corps.querySelector('#cre-taille').value;
    let l, h;
    if (val === 'perso') { l = +corps.querySelector('#cre-l').value; h = +corps.querySelector('#cre-h').value; }
    else { l = h = +val; }
    const opts = {
      taille: Math.max(l, h), l, h,
      niveauMer: +corps.querySelector('#cre-mer').value / 100,
      iles: +corps.querySelector('#cre-iles').value / 100,
      montagnes: +corps.querySelector('#cre-mont').value / 100,
      humidite: +corps.querySelector('#cre-hum').value / 100,
      temperature: +corps.querySelector('#cre-temp').value / 100,
      graine: corps.querySelector('#cre-graine').value || undefined
    };
    m.classList.remove('ouvert');
    PG.creerNouveauMonde(opts);
  };
};

/* Vue par défaut d'un monde : zoom lisible, centré sur un village */
PG.vueParDefaut = function () {
  const m = PG.monde;
  if (!m || !m.carte) return;
  const v = m.villages[0];
  PG.camera.centrer(m.carte);
  if (v) { PG.camera.x = v.x; PG.camera.y = v.y; }
  PG.camera.zoom = 8;
  PG.camera.clamp(m.carte);
};

/* Crée et lance un monde neuf */
PG.creerNouveauMonde = function (opts) {
  PG.notifier('Génération du monde…');
  setTimeout(() => {
    const carte = PG.genererMonde(opts);
    const m = new PG.Monde();
    m.carte = carte;
    PG.monde = m;
    PG.Rendu.derniereCarte = null;
    PG.vueParDefaut();
    PG.Rendu._claimsSale = true;
    if (PG.Globe.actif) PG.Globe.construireTexture(true);
    PG.notifier(`Monde ${carte.l}×${carte.h} créé — graine « ${carte.graine} ».`);
  }, 30);
};

/* Remplace le monde courant (chargement) */
PG.chargerMonde = function (m) {
  PG.monde = m;
  PG.Rendu.derniereCarte = null;
  PG.vueParDefaut();
  PG.Rendu._claimsSale = true;
  PG.Rendu.flushClaims(m.carte);
  if (PG.Globe.actif) PG.Globe.construireTexture(true);
  PG.construireBarreOutils(document.getElementById('outils-liste'));
};

/* Agrandit le monde en cours : recopie l'ancien au centre, génère
   de nouveaux bords avec la même graine */
PG.agrandirMonde = function () {
  const m = PG.monde;
  const ancienne = m.carte;
  const facteur = 1.5;
  const nl = Math.round(ancienne.l * facteur), nh = Math.round(ancienne.h * facteur);
  if (nl > 4096 || nh > 4096) { PG.notifier('Taille maximale atteinte (4096).'); return; }
  const ox = Math.floor((nl - ancienne.l) / 2), oy = Math.floor((nh - ancienne.h) / 2);
  const carte = new PG.CarteTuiles(nl, nh);
  carte.graine = ancienne.graine;
  /* recopie de l'ancien monde au centre */
  for (let y = 0; y < ancienne.h; y++) {
    for (let x = 0; x < ancienne.l; x++) {
      const i = ancienne.idx(x, y);
      carte.terrain[carte.idx(x + ox, y + oy)] = ancienne.terrain[i];
      carte.altitude[carte.idx(x + ox, y + oy)] = ancienne.altitude[i];
      carte.temp[carte.idx(x + ox, y + oy)] = ancienne.temp[i];
      carte.humid[carte.idx(x + ox, y + oy)] = ancienne.humid[i];
      carte.claims[carte.idx(x + ox, y + oy)] = ancienne.claims[i];
    }
  }
  /* génération des nouveaux bords : bruit à la même graine */
  const graineNum = typeof ancienne.graine === 'number' ? ancienne.graine : PG.hashGraine(String(ancienne.graine));
  const fElev = PG.creerFbm(graineNum + 1, 4, 32);
  const fTemp = PG.creerFbm(graineNum + 2, 3, 16);
  const fHum = PG.creerFbm(graineNum + 3, 3, 16);
  for (let y = 0; y < nh; y++) {
    for (let x = 0; x < nl; x++) {
      const dansAncien = x >= ox && x < ox + ancienne.l && y >= oy && y < oy + ancienne.h;
      if (dansAncien) continue;
      let e = fElev(x * 0.03, y * 0.03);
      /* fond océan à la jonction pour une côte naturelle */
      const distanceBord = Math.min(x - ox, ox + ancienne.l - x, y - oy, oy + ancienne.h - y);
      if (distanceBord < 12) e = Math.min(e, 0.15 + distanceBord * 0.02);
      const t = PG.clamp(fTemp(x * 0.06, y * 0.06) * 0.7 + (y / nh) * 0.5, 0, 1);
      const h = PG.clamp(fHum(x * 0.06 + 40, y * 0.06 + 40), 0, 1);
      carte.placer(x, y, PG.classifierTerrain(e, t, h, 0.42), e, t, h);
    }
  }
  m.carte = carte;
  /* décale villages et créatures */
  for (const v of m.villages) { v.x += ox; v.y += oy; for (const b of v.batiments) { b.x += ox; b.y += oy; } }
  for (const c of m.creatures) { c.x += ox; c.y += oy; }
  m.feu = new Map([...m.feu].map(([i, ttl]) => {
    const x = (i % ancienne.l) + ox, y = ((i / ancienne.l) | 0) + oy;
    return [carte.idx(x, y), ttl];
  }));
  PG.Rendu.derniereCarte = null;
  PG.Rendu._claimsSale = true;
  PG.vueParDefaut();
  if (PG.Globe.actif) PG.Globe.construireTexture(true);
  PG.notifier(`Le monde s'étend désormais sur ${nl}×${nh} tuiles.`);
};
