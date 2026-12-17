/* ============================================================
   PixelGod — Définition des terrains (tiles)
   Chaque terrain a des propriétés de simulation :
     fertile  : fertilité (récoltes, pousse des forêts) 0..1
     temp     : température indicative 0..1
     humide   : humidité 0..1
     danger   : danger naturel 0..1
     eau      : tile aquatique (bloque la plupart des créatures)
     marchable: les créatures terrestres peuvent y marcher
     propage  : liste [terrainCible, proba] — ce terrain envahit
                progressivement ses voisins
     brule    : le terrain peut prendre feu
   Les couleurs ont deux tons pour donner de la texture au sol.
   ============================================================ */
window.PG = window.PG || {};

PG.TERRAINS = [
  { id:'ocean',    nom:'Océan profond',  c1:'#1a3a6a', c2:'#15305c', fertile:0,    temp:0.4, humide:1,   danger:0.3, eau:true,  marchable:false, brule:false,
    propage:[] },
  { id:'eau',      nom:'Eau peu profonde', c1:'#3a7ab8', c2:'#2f6ba6', fertile:0.1, temp:0.5, humide:1,  danger:0.1, eau:true,  marchable:false, brule:false,
    propage:[] },
  { id:'sable',    nom:'Sable',          c1:'#e0d090', c2:'#d4c27e', fertile:0.15, temp:0.8, humide:0.1, danger:0,   eau:false, marchable:true,  brule:false,
    propage:[['desert',0.004]] },
  { id:'plaine',   nom:'Plaine',         c1:'#7ab04a', c2:'#6da042', fertile:0.9,  temp:0.55, humide:0.4, danger:0,  eau:false, marchable:true,  brule:true,
    propage:[['foret',0.002]] },
  { id:'foret',    nom:'Forêt',          c1:'#3a7a34', c2:'#2f6a2c', fertile:0.7,  temp:0.5, humide:0.7, danger:0.05, eau:false, marchable:true, brule:true,
    propage:[['plaine',0.001],['foret',0.003]] },
  { id:'bouleau',  nom:'Forêt de bouleaux', c1:'#8ab86a', c2:'#c8d8a8', fertile:0.6, temp:0.35, humide:0.5, danger:0, eau:false, marchable:true, brule:true,
    propage:[['foret',0.001],['bouleau',0.002]] },
  { id:'jungle',   nom:'Jungle',         c1:'#1e6a3a', c2:'#14522c', fertile:0.8,  temp:0.85, humide:0.9, danger:0.3, eau:false, marchable:true, brule:true,
    propage:[['jungle',0.002],['marais',0.001]] },
  { id:'savane',   nom:'Savane',         c1:'#b8a850', c2:'#a89844', fertile:0.5,  temp:0.8, humide:0.2, danger:0.05, eau:false, marchable:true, brule:true,
    propage:[['desert',0.002],['savane',0.001]] },
  { id:'toundra',  nom:'Toundra',        c1:'#9ab0a0', c2:'#8aa092', fertile:0.2,  temp:0.15, humide:0.3, danger:0.05, eau:false, marchable:true, brule:false,
    propage:[['toundra',0.001]] },
  { id:'neige',    nom:'Neige',          c1:'#e8eef4', c2:'#d8e2ec', fertile:0.05, temp:0.02, humide:0.2, danger:0.15, eau:false, marchable:true, brule:false,
    propage:[['neige',0.001],['toundra',0.001]] },
  { id:'montagne', nom:'Montagne',       c1:'#8a8a8a', c2:'#747474', fertile:0,    temp:0.2, humide:0.2, danger:0.2, eau:false, marchable:true, brule:false,
    propage:[] },
  { id:'colline',  nom:'Colline',        c1:'#8aa05a', c2:'#7c9250', fertile:0.45, temp:0.45, humide:0.35, danger:0, eau:false, marchable:true, brule:true,
    propage:[['colline',0.001]] },
  { id:'marais',   nom:'Marécage',       c1:'#5a6a4a', c2:'#4a5a3e', fertile:0.5,  temp:0.5, humide:0.95, danger:0.3, eau:false, marchable:true, brule:false,
    propage:[['marais',0.002],['eau',0.001]] },
  { id:'volcan',   nom:'Volcan',         c1:'#4a3a3a', c2:'#3a2c2c', fertile:0,    temp:1,   humide:0,   danger:1,   eau:false, marchable:true, brule:false,
    propage:[['lave',0.001]] },
  { id:'lave',     nom:'Lave',           c1:'#e85020', c2:'#c03810', fertile:0,    temp:1,   humide:0,   danger:1,   eau:false, marchable:false, brule:false,
    propage:[['volcan',0.002]] },
  { id:'toxique',  nom:'Biome toxique',  c1:'#7aa020', c2:'#64841a', fertile:0.1,  temp:0.5, humide:0.4, danger:0.8, eau:false, marchable:true, brule:false,
    propage:[['toxique',0.006],['plaine',0.002],['foret',0.002],['eau',0.001]] },
  { id:'enchante', nom:'Biome enchanté', c1:'#b070c8', c2:'#9a58b4', fertile:1,    temp:0.5, humide:0.6, danger:0.1, eau:false, marchable:true, brule:true,
    propage:[['enchante',0.0015]] },
  { id:'celeste',  nom:'Biome céleste',  c1:'#f0e8c0', c2:'#e8dca8', fertile:0.8,  temp:0.4, humide:0.3, danger:0,   eau:false, marchable:true, brule:false,
    propage:[['celeste',0.001]] },
  { id:'desert',   nom:'Désert',         c1:'#e0b870', c2:'#d2a860', fertile:0.05, temp:0.95, humide:0.02, danger:0.05, eau:false, marchable:true, brule:false,
    propage:[['desert',0.004],['sable',0.002]] }
];
PG.TERRAIN_PAR_ID = {};
PG.TERRAINS.forEach((t, i) => { t.index = i; PG.TERRAIN_PAR_ID[t.id] = i; });
PG.T = PG.TERRAIN_PAR_ID; /* raccourci : PG.T.plaine, PG.T.lave, ... */

/* Pré-calcul des couleurs en composantes RGB : le moteur de rendu
   les utilise pour peindre les tuiles sans re-analyser l'hex à
   chaque frame (indispensable aux mondes 1024² et plus). */
PG.TERRAINS.forEach(t => {
  t.rgb1 = [parseInt(t.c1.slice(1, 3), 16), parseInt(t.c1.slice(3, 5), 16), parseInt(t.c1.slice(5, 7), 16)];
  t.rgb2 = [parseInt(t.c2.slice(1, 3), 16), parseInt(t.c2.slice(3, 5), 16), parseInt(t.c2.slice(5, 7), 16)];
});

/* Terrain de feu virtuel (incendie, superposé à un terrain brûlé) */
PG.ID_FEU = 255;

/* Couleur d'une tile avec variation pseudo-aléatoire (texture) */
PG.couleurTile = function (terrainIdx, x, y) {
  const t = PG.TERRAINS[terrainIdx];
  const v = ((x * 73856093) ^ (y * 19349663)) & 0xffff;
  const d = ((v & 15) - 8) * 2.2; /* -17.6 .. +15.4 de variation */
  const hex = (v & 16) ? t.c1 : t.c2;
  const r = PG.clamp(parseInt(hex.slice(1, 3), 16) + d, 0, 255) | 0;
  const g = PG.clamp(parseInt(hex.slice(3, 5), 16) + d, 0, 255) | 0;
  const b = PG.clamp(parseInt(hex.slice(5, 7), 16) + d, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
};

/* Cette tile peut-elle accueillir un village / une créature terrestre ? */
PG.terrainHabitatOK = (idx) => PG.TERRAINS[idx] && PG.TERRAINS[idx].marchable;
