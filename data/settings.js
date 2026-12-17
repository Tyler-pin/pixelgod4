/* ============================================================
   PixelGod — Paramètres par défaut (fichier ÉDITABLE)
   Ces valeurs sont chargées au démarrage puis modifiables en jeu
   via le panneau Paramètres ; elles sont aussi sauvegardées avec
   chaque monde.
   ============================================================ */
window.PG_DATA = window.PG_DATA || {};
window.PG_DATA.parametres = {
  vitesse: 1,              /* 0 = pause, 1, 2, 5 ou 50 */
  frequenceDesastres: 1,   /* multiplicateur (0.25 à 4) */
  agressiviteMonstres: 1,  /* multiplicateur d'agressivité (0 à 3) */
  natalite: 1,             /* multiplicateur de natalité */
  mortalite: 1,            /* multiplicateur de mortalité */
  generosite: 1,           /* générosité des récoltes */
  armeeMax: 40,            /* guerriers max par royaume */
  popMax: 1500,            /* population totale max du monde */
  faim: true,              /* les créatures doivent manger */
  vieillissement: true,    /* les créatures vieillissent et meurent */
  reproduction: true,      /* les créatures se reproduisent */
  meteo: true,             /* la pluie éteint les incendies */
  frontieres: true,        /* afficher les frontières des royaumes */
  spritesDetailles: true,  /* sprites détaillés vs points de couleur */
  grille: false,           /* afficher la grille de tiles */
  /* ---------- Réalisme (tout est désactivable) ---------- */
  vagues: 1,               /* intensité des vagues et de la mousse (0 = off) */
  erosion: 1,              /* vitesse d'érosion des pentes (0 = off) */
  ecoulement: 1,           /* vitesse d'écoulement de l'eau (0 = off) */
  vent: 1,                 /* force du vent (vagues, pluie) */
  jourNuit: true,          /* cycle jour/nuit avec lumières des villages */
  dureeJour: 240,          /* durée d'une journée en pas de simulation */
  empreintes: true,        /* traces de pas dans le sable */
  tailleCreatures: 1,      /* taille globale des créatures (0.5 à 5) */
  qualite: 'moyenne',      /* qualité visuelle : faible / moyenne / elevee */
  /* Événements automatiques : {actif, frequence} copiés depuis events.js */
  evenementsAuto: {},
  /* Modificateurs climatiques temporaires (érés glaciaires, canicules) */
  tempModif: 0             /* -1 (glacial) à +1 (caniculaire) */
};
