/* ============================================================
   PixelGod — Icônes pixel générées en code
   Aucune image externe : chaque icône est une petite grille de
   caractères dessinée sur un canvas hors écran et mise en cache.
   Utilisée par la barre d'outils, la barre supérieure et les
   sélecteurs d'espèces / de terrains.
   ============================================================ */
window.PG = window.PG || {};

/* ---------- Bibliothèque d'icônes ----------
   Chaque entrée : { pal: {caractère: couleur}, g: [lignes] }
   '.' = pixel transparent. 'o' = contour sombre automatique
   si absent de la palette. */
PG.ICONES = {
  /* --- Onglets --- */
  monde: { pal: { a: '#3a7ab8', b: '#58a860' }, g: [
    '.aaaaaa..',
    'aabbaaaaa',
    'abbbbaaaa',
    'aabbaabba',
    'aaaabbbbb',
    'aaaabbbaa',
    'aaaaaaaaa',
    '.aaaaaa..'] },
  chateau: { pal: { c: '#b8b8c0', d: '#4a3a2a' }, g: [
    'c..cc..c',
    'cccccccc',
    'ccdccdcc',
    'cccccccc',
    'cccccccc',
    'ccddddcc',
    'ccddddcc'] },
  patte: { pal: { c: '#d8b878' }, g: [
    '.c.c.c..',
    '.c.c.c..',
    '........',
    '........',
    '.ccccc..',
    'ccccccc.',
    'ccccccc.',
    '.ccccc..'] },
  tempete: { pal: { a: '#9aa8c0', b: '#f0d048' }, g: [
    '..aaaa..',
    '.aaaaaa.',
    'aaaaaaa.',
    '........',
    '...bb...',
    '..bb....',
    '.bb.....',
    '.b......'] },
  boom: { pal: { c: '#f0a030', d: '#f8e060' }, g: [
    '...c....',
    '..ccc...',
    'c.cdc.c.',
    '.ccddc..',
    'ccdddcc.',
    '.ccddc..',
    'c.cdc.c.',
    '..ccc...'] },
  sablier: { pal: { c: '#c8a860', d: '#e8d8a0' }, g: [
    'cccccccc',
    '.cddddc.',
    '..dddd..',
    '...dd...',
    '...dd...',
    '..d..d..',
    '.c....c.',
    'cccccccc'] },

  /* --- Onglet Monde --- */
  pinceau: { pal: { c: '#b07830', b: '#d8d8e0' }, g: [
    '.....bb.',
    '....bbbb',
    '...ccbb.',
    '..ccc...',
    '.ccc....',
    'ccc.....',
    'cc......'] },
  monter: { pal: { c: '#7ac060' }, g: [
    '...cc...',
    '..cccc..',
    '.cccccc.',
    'cc.cc.cc',
    '...cc...',
    '...cc...',
    '...cc...',
    '...cc...'] },
  descendre: { pal: { c: '#e08050' }, g: [
    '...cc...',
    '...cc...',
    '...cc...',
    '...cc...',
    'cc.cc.cc',
    '.cccccc.',
    '..cccc..',
    '...cc...'] },
  arbre: { pal: { c: '#3a8a3a', d: '#6a4a28' }, g: [
    '..ccc...',
    '.ccccc..',
    'ccccccc.',
    '.ccccc..',
    '...d....',
    '...d....',
    '..ddd...'] },
  goutte: { pal: { c: '#4a9ad8', e: '#a8d8f0' }, g: [
    '...c....',
    '...c....',
    '..ccc...',
    '.ccccc..',
    'cceccecc',
    'ccccccc.',
    '.ccccc..',
    '..ccc...'] },
  riviere: { pal: { c: '#4a9ad8' }, g: [
    'cc......',
    '.cc.....',
    '..cc....',
    '...cc...',
    '....cc..',
    '.....cc.',
    '......cc',
    '.......c'] },
  volcan: { pal: { c: '#5a4a4a', d: '#f06020' }, g: [
    '...dd...',
    '..cddc..',
    '.ccddcc.',
    '.cccccc.',
    'cccccccc',
    'cccccccc'] },

  /* --- Onglet Royaumes --- */
  hutte: { pal: { c: '#a04a30', d: '#8a6a42', e: '#4a3a2a' }, g: [
    '...cc...',
    '..cccc..',
    '.cccccc.',
    'cccccccc',
    '.cddddc.',
    '.cdeedc.',
    '.cddddc.'] },
  crayon: { pal: { c: '#e0b050', d: '#909098', b: '#c89060' }, g: [
    '......dd',
    '.....ccd',
    '....ccc.',
    '...ccc..',
    '..ccc...',
    '.bcc....',
    'bb......'] },
  fusion: { pal: { c: '#d8b040' }, g: [
    'c......c',
    'cc....cc',
    '.c....c.',
    '.cc..cc.',
    '..cccc..',
    '..cccc..',
    '.cc..cc.',
    '.c....c.'] },
  ciseaux: { pal: { c: '#c0c0c8' }, g: [
    'c....c..',
    'cc..cc..',
    '.cccc...',
    '..cc....',
    '.cccc...',
    'cc..cc..',
    'c....c..'] },

  /* --- Onglet Désastres --- */
  foudre: { pal: { c: '#f8e040' }, g: [
    '....cc..',
    '...cc...',
    '..cccc..',
    '....cc..',
    '...cc...',
    '..cc....',
    '.cc.....',
    'cc......'] },
  meteorite: { pal: { c: '#d08040', f: '#f0b060' }, g: [
    '......cc',
    '.....cc.',
    '....ff..',
    '..ccf...',
    '.ccccc..',
    'ccccccc.',
    '.ccccc..',
    '..ccc...'] },
  fissure: { pal: { c: '#c08050', d: '#806040' }, g: [
    'cc.cc.cc',
    '.c.c.c..',
    '..c.c...',
    '..ccc...',
    '...c....',
    '..c.c...',
    '.c...c..',
    'cc...cc.'] },
  tsunami: { pal: { c: '#4a9ad8', e: '#a8d8f0' }, g: [
    '........',
    '...cc...',
    '..ccec..',
    '.ccccec.',
    'cccccccc',
    '.c.cc.c.',
    '..c..c..'] },
  flamme: { pal: { c: '#f07020', d: '#f8e060' }, g: [
    '....c...',
    '...cc...',
    '...ccc..',
    '..ccdc..',
    '.ccddcc.',
    '.cdccdc.',
    '..cccc..',
    '...cc...'] },
  acide: { pal: { c: '#a0d030' }, g: [
    '.c..c...',
    '.c..c.c.',
    'ccc.ccc.',
    '.c..c.c.',
    '........',
    'cccccccc',
    'cccccccc'] },
  crane: { pal: { c: '#e8e8e0', d: '#303038' }, g: [
    '.ccccc..',
    'ccccccc.',
    'cdccdcc.',
    'ccccccc.',
    '.ccccc..',
    '.c.c.c..'] },
  soleil: { pal: { c: '#f0c040', d: '#f8e890' }, g: [
    'c..c..c.',
    '.cddddc.',
    '..dddd..',
    'ccddddcc',
    '..dddd..',
    '.cddddc.',
    'c..c..c.'] },
  flocon: { pal: { c: '#a8d8f0' }, g: [
    'c..c..c.',
    '.c.c.c..',
    '..ccc...',
    'ccccccc.',
    '..ccc...',
    '.c.c.c..',
    'c..c..c.'] },

  /* --- Onglet Destruction --- */
  bombe: { pal: { c: '#40404c', d: '#60606c', f: '#f0b060' }, g: [
    '......f.',
    '.....f..',
    '...cc...',
    '..dccc..',
    '.dcccccc',
    '.cccccc.',
    '..cccc..'] },
  plasma: { pal: { c: '#9040d0', d: '#d090f0' }, g: [
    '..cccc..',
    '.cddddc.',
    'ccdddccc',
    'cdddddcc',
    'ccdddccc',
    '.cddddc.',
    '..cccc..'] },
  trou: { pal: { c: '#5848a0', d: '#101018' }, g: [
    '..cccc..',
    '.c....c.',
    'c..dd..c',
    'c.dddd.c',
    'c..dd..c',
    '.c....c.',
    '..cccc..'] },
  tnt: { pal: { c: '#d03030', d: '#f0e0d0' }, g: [
    '..c..c..',
    '..c..c..',
    '.cccccc.',
    '.cddddc.',
    '.cddddc.',
    '.cddddc.',
    '.cccccc.'] },
  bombe_marine: { pal: { c: '#40404c', d: '#60606c', f: '#f0b060', e: '#4a9ad8' }, g: [
    '......f.',
    '.....f..',
    '...cc...',
    '..dccc..',
    '.dcccccc',
    '.cccccc.',
    'eeeeeeee'] },
  /* --- Barre supérieure --- */
  loupe: { pal: { c: '#d8d8e0' }, g: [
    '.ccc....',
    'c...c...',
    'c...c...',
    'c...c...',
    '.ccc....',
    '...ccc..',
    '....ccc.',
    '.....cc.'] },
  graphique: { pal: { c: '#d8b040', d: '#7ac060', e: '#4a9ad8' }, g: [
    '........',
    '.....cc.',
    '.....cc.',
    '..dd.cc.',
    '..dd.ee.',
    'ccdd.ee.',
    'ccdd.ee.'] },
  etoile: { pal: { c: '#f0d048' }, g: [
    '...c....',
    '...c....',
    '..ccc...',
    'ccccccc.',
    '.ccccc..',
    '..ccc...',
    '.c...c..'] },
  coeur: { pal: { c: '#e05060' }, g: [
    '.cc.cc..',
    'ccccccc.',
    'ccccccc.',
    'ccccccc.',
    '.ccccc..',
    '..ccc...',
    '...c....'] },
  reglages: { pal: { c: '#c8c8d0', d: '#f0d048' }, g: [
    'cccccccc',
    '...d....',
    '........',
    'cccccccc',
    '......d.',
    '........',
    'cccccccc',
    '...d....'] },
  interrogation: { pal: { c: '#d8d8e0' }, g: [
    '.ccccc..',
    'cc...cc.',
    '.....cc.',
    '...ccc..',
    '...cc...',
    '........',
    '...cc...',
    '...cc...'] },
  disquette: { pal: { c: '#6090d0', d: '#e8e8f0' }, g: [
    'cccccccc',
    'cddccddc',
    'cddccddc',
    'cccccccc',
    'cddddddc',
    'cddddddc',
    'cddddddc',
    'cccccccc'] },
  plus: { pal: { c: '#7ac060' }, g: [
    '...cc...',
    '...cc...',
    '...cc...',
    'cccccccc',
    'cccccccc',
    '...cc...',
    '...cc...',
    '...cc...'] },
  pause: { pal: { c: '#e8e8f0' }, g: [
    'cc..cc',
    'cc..cc',
    'cc..cc',
    'cc..cc',
    'cc..cc',
    'cc..cc',
    'cc..cc',
    'cc..cc'] },
  lecture: { pal: { c: '#e8e8f0' }, g: [
    'c.......',
    'cc......',
    'ccc.....',
    'cccc....',
    'ccccc...',
    'cccc....',
    'ccc.....',
    'cc......'] },
  globe_petit: { pal: { a: '#3a7ab8', b: '#58a860' }, g: [
    '.aaaaaa.',
    'aabbaaaa',
    'abbbbaaa',
    'aabbaabb',
    'aaaabbba',
    '.aaaaaa.'] },
  carte: { pal: { c: '#c8a870', b: '#4a9ad8', d: '#58a860' }, g: [
    'cccccccc',
    'cbbddbbc',
    'cbbbddbc',
    'cbbddbbc',
    'ccbddbcc',
    'cccccccc'] }
};

/* Cache des icônes : clé → data-URL (réutilisable dans des <img>) */
PG._cacheIcones = new Map();

/* Rend l'icône pixel demandée sur un canvas neuf et renvoie sa
   data-URL. `taille` : côté en pixels. */
PG.iconeURL = function (id, taille = 22) {
  const cle = id + '@' + taille;
  if (PG._cacheIcones.has(cle)) return PG._cacheIcones.get(cle);
  const def = PG.ICONES[id];
  if (!def) return null;
  const h = def.g.length, l = def.g[0].length;
  const cv = document.createElement('canvas');
  cv.width = taille; cv.height = taille;
  const g = cv.getContext('2d');
  const echelle = Math.max(1, Math.floor(taille / Math.max(l, h)));
  const decX = Math.floor((taille - l * echelle) / 2);
  const decY = Math.floor((taille - h * echelle) / 2);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < def.g[y].length; x++) {
      const ch = def.g[y][x];
      if (ch === '.' || ch === ' ') continue;
      g.fillStyle = def.pal[ch] || '#181820';
      g.fillRect(decX + x * echelle, decY + y * echelle, echelle, echelle);
    }
  }
  const url = cv.toDataURL();
  PG._cacheIcones.set(cle, url);
  return url;
};

/* Crée un élément <img> pixelisé à partir d'une data-URL en cache. */
PG.imgDepuisURL = function (url, taille, alt = '') {
  const img = document.createElement('img');
  img.src = url; img.width = taille; img.height = taille;
  img.alt = alt; img.draggable = false;
  img.className = 'ico-img';
  return img;
};

/* Icône d'une espèce : la créature dessinée en formes lisses
   (même moteur que dans le monde), posée et statique. */
PG.iconeEspeceURL = function (especeId, taille = 30) {
  const cle = 'esp:' + especeId + '@' + taille;
  if (PG._cacheIcones.has(cle)) return PG._cacheIcones.get(cle);
  const esp = PG.especeParId(especeId);
  const cv = document.createElement('canvas');
  cv.width = taille; cv.height = taille;
  const g = cv.getContext('2d');
  if (esp && PG.dessinerCorpsCreature) {
    g.imageSmoothingEnabled = true;
    PG.dessinerCorpsCreature(g, esp, taille / 2, taille * 0.94, taille * 0.82, {
      phase: 0, peau: esp.couleur,
      vetement: PG._assombri ? PG._assombri(esp.couleur, 0.8) : esp.detail,
      cheveux: esp.detail,
      arme: esp.type === 'civilise' ? 'epee' : null
    });
  }
  const url = cv.toDataURL();
  PG._cacheIcones.set(cle, url);
  return url;
};

/* Icône d'un terrain : petite tuile texturée (2 tons + liseré). */
PG.iconeTerrainURL = function (terrain, taille = 22) {
  const cle = 'ter:' + terrain.id + '@' + taille;
  if (PG._cacheIcones.has(cle)) return PG._cacheIcones.get(cle);
  const cv = document.createElement('canvas');
  cv.width = taille; cv.height = taille;
  const g = cv.getContext('2d');
  const moitie = taille / 2;
  g.fillStyle = terrain.c1; g.fillRect(0, 0, taille, taille);
  g.fillStyle = terrain.c2;
  g.fillRect(0, 0, moitie, moitie);
  g.fillRect(moitie, moitie, moitie, moitie);
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.fillRect(2, taille - 5, 3, 3);
  g.fillRect(taille - 6, 2, 3, 3);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.fillRect(0, taille - 3, taille, 3);
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.strokeRect(0.5, 0.5, taille - 1, taille - 1);
  const url = cv.toDataURL();
  PG._cacheIcones.set(cle, url);
  return url;
};

/* Insère l'icône `id` dans tous les éléments [data-ico] du sous-arbre
   (barre supérieure, aide…). Taille via data-ico-taille. */
PG.decorerIcones = function (racine = document) {
  racine.querySelectorAll('[data-ico]').forEach(el => {
    if (el.querySelector('img.ico-img')) return;
    const t = el.dataset.icoTaille ? +el.dataset.icoTaille : 18;
    const url = PG.iconeURL(el.dataset.ico, t);
    if (url) el.insertBefore(PG.imgDepuisURL(url, t, el.dataset.ico), el.firstChild);
  });
};
