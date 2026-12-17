/* ============================================================
   PixelGod — Sauvegarde / chargement des mondes
   Format JSON : carte compressée en RLE (terrain, claims),
   créatures compactées, villages, royaumes, horloge et stats.
   Stockage : localStorage (3 emplacements) + export/import fichier.
   ============================================================ */
window.PG = window.PG || {};

/* Compresse un tableau d'entiers en paires [valeur, longueur] */
PG.rleEncoder = function (arr) {
  const out = [];
  let v = arr[0], n = 1;
  for (let i = 1; i < arr.length; i++) {
    if (arr[i] === v && n < 65535) n++;
    else { out.push(v, n); v = arr[i]; n = 1; }
  }
  if (n > 0) out.push(v, n);
  return out;
};

PG.rleDecoder = function (paires, taille) {
  const out = new Uint16Array(taille);
  let i = 0;
  for (let p = 0; p < paires.length; p += 2) {
    const v = paires[p], n = paires[p + 1];
    out.fill(v, i, i + n);
    i += n;
  }
  return out;
};

/* Sérialise tout le monde en objet JSON-able */
PG.serialiserMonde = function (m) {
  const carte = m.carte;
  const creatures = m.creatures.map(c => [c.id, c.esp, +c.x.toFixed(2), +c.y.toFixed(2), c.pv | 0, c.pvMax | 0,
    c.atk, c.def, +c.vit.toFixed(2), +c.fert.toFixed(2), +c.age.toFixed(2), c.sexe, c.nom, c.xp | 0,
    c.niveau, c.arme || '', c.traits.join(','), c.royaume, c.village, c.hero ? 1 : 0, c.malade ? 1 : 0, c.fige ? 1 : 0,
    c.taillePerso ?? 1]);
  return {
    version: 2, graine: carte.graine, l: carte.l, h: carte.h,
    tick: m.tick, anneeDepart: m.anneeDepart,
    niveauMer: carte.niveauMer,
    terrain: PG.rleEncoder(carte.terrain), claims: PG.rleEncoder(carte.claims),
    altitude: PG.rleEncoder(carte.altitude), tempC: PG.rleEncoder(carte.temp), humidC: PG.rleEncoder(carte.humid),
    eauC: PG.rleEncoder(carte.eau), fertC: PG.rleEncoder(carte.fert),
    sablesMouvants: carte.sablesMouvants ? [...carte.sablesMouvants] : [],
    creatures,
    villages: m.villages.map(v => ({ id: v.id, royaume: v.royaume, x: v.x, y: v.y, nom: v.nom,
      niveau: v.niveau, batiments: v.batiments, rayon: v.rayon, hp: v.hp, ressources: v.ressources })),
    royaumes: m.royaumes.map(r => ({ ...r, guerres: [...r.guerres], alliances: [...r.alliances] })),
    feu: [...m.feu], eres: m.eres, ereActuelle: m.ereActuelle, stats: m.stats,
    prochainId: m.prochainId, tempModif: m.tempModif, tempReste: m.tempReste,
    parametres: PG.parametres
  };
};

/* Reconstruit un monde depuis une sauvegarde */
PG.deserialiserMonde = function (s) {
  const m = new PG.Monde();
  const taille = s.l * s.h;
  m.carte = new PG.CarteTuiles(s.l, s.h);
  m.carte.graine = s.graine;
  m.carte.terrain = PG.rleDecoder(s.terrain, taille);
  m.carte.claims = PG.rleDecoder(s.claims, taille);
  m.carte.altitude = PG.rleDecoder(s.altitude, taille);
  m.carte.temp = PG.rleDecoder(s.tempC, taille);
  m.carte.humid = PG.rleDecoder(s.humidC, taille);
  /* eau et fertilité : v2 ; si absent (v1), recalcul depuis le terrain */
  if (s.eauC) m.carte.eau = PG.rleDecoder(s.eauC, taille);
  else for (let i = 0; i < taille; i++)
    if (PG.TERRAINS[m.carte.terrain[i]].eau) m.carte.eau[i] = 200;
  if (s.fertC) m.carte.fert = PG.rleDecoder(s.fertC, taille);
  else for (let i = 0; i < taille; i++)
    m.carte.fert[i] = Math.round(PG.TERRAINS[m.carte.terrain[i]].fertile * 255);
  m.carte.niveauMer = s.niveauMer ?? 0.42;
  m.carte.sablesMouvants = new Set(s.sablesMouvants || []);
  m.tick = s.tick; m.anneeDepart = s.anneeDepart; m.eres = s.eres;
  m.ereActuelle = s.ereActuelle; m.stats = s.stats; m.prochainId = s.prochainId;
  m.tempModif = s.tempModif; m.tempReste = s.tempReste;
  m.feu = new Map(s.feu);
  m.villages = s.villages;
  m.royaumes = s.royaumes.map(r => ({ ...r, guerres: [...r.guerres], alliances: [...r.alliances] }));
  for (const t of s.creatures) {
    const [id, esp, x, y, pv, pvMax, atk, def, vit, fert, age, sexe, nom, xp, niveau,
      arme, traits, royaume, village, hero, malade, fige, taillePerso] = t;
    if (!PG.especeParId(esp)) continue; /* espèce inconnue (données modifiées) */
    m.creatures.push({ id, esp, x, y, pv, pvMax, atk, def, vit, fert, age, sexe, nom, xp, niveau,
      arme: arme || null, traits: traits ? traits.split(',') : [], royaume, village,
      etat: 'errance', cible: null, cx: 0, cy: 0, cooldown: 0,
      fige: !!fige, hero: !!hero, malade: !!malade, reserve: 1, villageAssaut: -1,
      taillePerso: taillePerso ?? 1 });
  }
  if (s.parametres) Object.assign(PG.parametres, s.parametres);
  /* pas besoin de marquer 1M de tuiles sales : le moteur redessine
     toute la carte quand la référence change (derniereCarte = null) */
  m.carte.sales.clear();
  return m;
};

/* ---------- Stockage ---------- */
PG.CLE_SAVE = 'pixelgod_sauvegarde';

PG.sauvegarder = function (m, emplacement = 0) {
  try {
    const json = JSON.stringify(PG.serialiserMonde(m));
    localStorage.setItem(PG.CLE_SAVE + emplacement, json);
    return { ok: true, taille: json.length };
  } catch (e) { return { ok: false, erreur: String(e) }; }
};

PG.charger = function (emplacement = 0) {
  const json = localStorage.getItem(PG.CLE_SAVE + emplacement);
  if (!json) return null;
  try { return PG.deserialiserMonde(JSON.parse(json)); }
  catch (e) { return null; }
};

PG.aSauvegarde = (emplacement = 0) => !!localStorage.getItem(PG.CLE_SAVE + emplacement);

/* Export dans un fichier téléchargé */
PG.exporterFichier = function (m) {
  const json = JSON.stringify(PG.serialiserMonde(m));
  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pixelgod_${m.carte.graine}_an${m.annee()}.json`.replace(/[^\w.-]/g, '_');
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};

/* Import depuis un fichier choisi par le joueur */
PG.importerFichier = function () {
  return new Promise((resoudre) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => {
      const f = input.files[0];
      if (!f) return resoudre(null);
      const fr = new FileReader();
      fr.onload = () => {
        try { resoudre(PG.deserialiserMonde(JSON.parse(fr.result))); }
        catch (e) { resoudre(null); }
      };
      fr.readAsText(f);
    };
    input.click();
  });
};
