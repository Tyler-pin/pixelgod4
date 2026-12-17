/* ============================================================
   PixelGod — Créatures lisses multi-parties (plus de pixel art)
   Chaque personnage est dessiné par formes vectorielles Canvas
   (ellipses, arcs, traits arrondis) : tête, torse, bras, jambes et
   arme sont des parties distinctes ANIMÉES séparément :
   marche (balancement bras/jambes), nage, combat, boiterie…
   Variations individuelles : âge (enfants plus petits, tête plus
   grosse), cheveux qui blanchissent, taille (espèce, individuelle,
   globale), vêtements à la couleur du royaume.
   États visibles : blessé (trace de sang, démarche boiteuse),
   malade (teint verdâtre), héros (aura dorée).
   ============================================================ */
window.PG = window.PG || {};

/* ---------- Utilitaires couleur ---------- */
PG._melange = function (hex1, hex2, k) {
  const a = parseInt(hex1.slice(1), 16), b = parseInt(hex2.slice(1), 16);
  const r = Math.round(((a >> 16) & 255) * (1 - k) + ((b >> 16) & 255) * k);
  const g = Math.round(((a >> 8) & 255) * (1 - k) + ((b >> 8) & 255) * k);
  const bl = Math.round((a & 255) * (1 - k) + (b & 255) * k);
  return `rgb(${r},${g},${bl})`;
};
PG._assombri = function (hex, f = 0.55) { return PG._melange(hex, '#000000', 1 - f); };

/* Taille réelle d'une créature en facteur multiplicatif :
   espèce × individuelle × croissance (enfant → adulte) × globale */
PG.facteurTaille = function (c) {
  const esp = PG.especeParId(c.esp);
  const perso = c.taillePerso ?? 1;
  const vie = esp ? esp.vie : 60;
  /* croissance : l'enfant grandit jusqu'à ~25 % de la vie */
  const adulte = vie * 0.25;
  const croissance = c.age >= adulte ? 1 : 0.45 + 0.55 * Math.max(0, c.age / adulte);
  return (esp ? esp.taille : 1) * perso * croissance * (PG.parametres.tailleCreatures || 1);
};

/* ---------- Dessin d'une créature entière (avec ombre et états) ---------- */
PG.dessinerCreature = function (ctx, c, taille, min = 5) {
  const esp = PG.especeParId(c.esp);
  if (!esp) return;
  const t = Math.max(min, taille) * PG.facteurTaille(c);
  const phase = performance.now() / 1000 * 6 + (c.id || 0) * 1.7;
  const royaume = c.royaume >= 0 && PG.monde ? PG.monde.royaume(c.royaume) : null;
  const x = c.x * taille, y = c.y * taille;

  /* ombre portée au sol */
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x, y + t * 0.42, t * 0.34, Math.max(1, t * 0.11), 0, 0, Math.PI * 2);
  ctx.fill();

  /* aura dorée des héros */
  if (c.hero) {
    ctx.save();
    ctx.shadowColor = '#ffd700';
    ctx.shadowBlur = Math.max(6, t * 1.2);
  }

  const opts = {
    phase,
    boite: c.pv < c.pvMax * 0.4,          /* démarche boiteuse si gravement blessé */
    peau: esp.couleur,
    vetement: royaume ? royaume.couleur : PG._assombri(esp.couleur, 0.8),
    cheveux: c.age > (esp.vie || 60) * 0.7 ? '#cfcfd4' : esp.detail,
    arme: c.arme
  };
  PG.dessinerCorpsCreature(ctx, esp, x, y, t, opts);

  if (c.hero) ctx.restore();

  /* états visibles par-dessus */
  if (c.malade) { /* teint verdâtre : voile léger sur le corps */
    ctx.fillStyle = 'rgba(120,200,60,0.22)';
    ctx.beginPath(); ctx.ellipse(x, y - t * 0.2, t * 0.4, t * 0.55, 0, 0, Math.PI * 2); ctx.fill();
  }
  if (c.pv < c.pvMax * 0.5 && taille >= 4) { /* trace de sang */
    ctx.fillStyle = 'rgba(190,30,30,0.85)';
    ctx.fillRect(x + t * 0.08, y - t * 0.15, Math.max(1, t * 0.12), Math.max(1, t * 0.12));
  }
  /* barre de vie uniquement si blessé */
  if (c.pv < c.pvMax && taille >= 6) {
    ctx.fillStyle = '#301010';
    ctx.fillRect(x - t * 0.35, y - t * 0.9, t * 0.7, Math.max(1.5, t * 0.09));
    ctx.fillStyle = '#40d040';
    ctx.fillRect(x - t * 0.35, y - t * 0.9, t * 0.7 * (c.pv / c.pvMax), Math.max(1.5, t * 0.09));
  }
  if (c.malade && taille >= 6) { /* marqueur de maladie */
    ctx.fillStyle = '#a0e040';
    ctx.beginPath(); ctx.arc(x + t * 0.32, y - t * 0.72, Math.max(1.5, t * 0.08), 0, Math.PI * 2); ctx.fill();
  }
};

/* ---------- Corps par gabarit (formes lisses) ---------- */
/* Dessine le corps d'une créature centré en (x, y = sol), taille t.
   opts : { phase, peau, vetement, cheveux, arme, boite } */
PG.dessinerCorpsCreature = function (ctx, esp, x, y, t, opts) {
  const P = opts.phase || 0;
  const boite = opts.boite ? 0.4 : 1; /* amplitude réduite d'un côté */
  const bal = Math.sin(P) * t * 0.16;
  const bal2 = Math.sin(P + Math.PI) * t * 0.16 * boite;
  ctx.lineCap = 'round';

  switch (esp.template) {
    case 'quadrupede': {
      /* corps, quatre pattes animées, queue, tête */
      ctx.strokeStyle = PG._assombri(opts.peau); ctx.lineWidth = Math.max(1, t * 0.1);
      for (let k = 0; k < 4; k++) {
        const px = x + (k < 2 ? -t * 0.22 : t * 0.22) + (k % 2 ? t * 0.08 : -t * 0.08);
        const swing = Math.sin(P * 1.2 + k * 1.6) * t * 0.1;
        ctx.beginPath(); ctx.moveTo(px, y - t * 0.3); ctx.lineTo(px + swing, y); ctx.stroke();
      }
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.4, t * 0.42, t * 0.22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(x + t * 0.38, y - t * 0.52, t * 0.16, t * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = opts.peau;
      ctx.beginPath(); ctx.moveTo(x - t * 0.4, y - t * 0.42);
      ctx.quadraticCurveTo(x - t * 0.6, y - t * 0.5, x - t * 0.55 + bal * 0.6, y - t * 0.66); ctx.stroke();
      ctx.fillStyle = opts.detail;
      ctx.beginPath(); ctx.arc(x + t * 0.44, y - t * 0.56, Math.max(0.8, t * 0.03), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'oiseau': {
      const battement = Math.sin(P * 2) * t * 0.3;
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.35, t * 0.2, t * 0.14, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + t * 0.16, y - t * 0.5, t * 0.11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e8a030'; /* bec */
      ctx.beginPath(); ctx.moveTo(x + t * 0.26, y - t * 0.5);
      ctx.lineTo(x + t * 0.38, y - t * 0.47); ctx.lineTo(x + t * 0.26, y - t * 0.44); ctx.fill();
      ctx.strokeStyle = PG._assombri(opts.peau, 0.75);
      ctx.lineWidth = Math.max(1, t * 0.09);
      for (const s of [-1, 1]) { /* ailes qui battent */
        ctx.beginPath(); ctx.moveTo(x, y - t * 0.38);
        ctx.quadraticCurveTo(x - t * 0.2, y - t * 0.38 - battement * s, x - t * 0.36, y - t * 0.3 - battement * s * 1.4);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.moveTo(x - t * 0.06, y - t * 0.2); ctx.lineTo(x - t * 0.02, y); /* pattes */
      ctx.stroke();
      break;
    }
    case 'poisson': {
      const wag = Math.sin(P * 1.5) * t * 0.1;
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.3, t * 0.3, t * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - t * 0.28, y - t * 0.3);
      ctx.lineTo(x - t * 0.45 - wag, y - t * 0.42); ctx.lineTo(x - t * 0.45 - wag, y - t * 0.18); ctx.fill();
      ctx.fillStyle = '#0c0c14';
      ctx.beginPath(); ctx.arc(x + t * 0.18, y - t * 0.33, Math.max(0.8, t * 0.035), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'blob': {
      const puls = 1 + Math.sin(P * 1.3) * 0.08;
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.25 * puls, t * 0.3 * puls, t * 0.28 * puls, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.beginPath(); ctx.ellipse(x - t * 0.08, y - t * 0.36 * puls, t * 0.08, t * 0.05, -0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0c0c14';
      ctx.beginPath(); ctx.arc(x + t * 0.1, y - t * 0.28, Math.max(0.8, t * 0.04), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'golem': {
      ctx.fillStyle = opts.peau;
      ctx.fillRect(x - t * 0.28, y - t * 0.75, t * 0.56, t * 0.5); /* torse massif */
      ctx.fillRect(x - t * 0.2, y - t * 0.95, t * 0.4, t * 0.22); /* tête carrée */
      ctx.strokeStyle = PG._assombri(opts.peau); ctx.lineWidth = Math.max(1.5, t * 0.14);
      ctx.beginPath(); ctx.moveTo(x - t * 0.28, y - t * 0.68); ctx.lineTo(x - t * 0.36, y - t * 0.2 + bal * 0.4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + t * 0.28, y - t * 0.68); ctx.lineTo(x + t * 0.36, y - t * 0.2 + bal2 * 0.4); ctx.stroke();
      ctx.fillStyle = opts.detail || '#e08030';
      ctx.fillRect(x - t * 0.12, y - t * 0.9, t * 0.07, t * 0.05); /* yeux lumineux */
      ctx.fillRect(x + t * 0.05, y - t * 0.9, t * 0.07, t * 0.05);
      break;
    }
    case 'dragon': {
      const battement = Math.sin(P * 1.4) * t * 0.22;
      ctx.strokeStyle = opts.peau; ctx.lineWidth = Math.max(1.5, t * 0.1);
      /* queue courbée */
      ctx.beginPath(); ctx.moveTo(x - t * 0.3, y - t * 0.35);
      ctx.quadraticCurveTo(x - t * 0.6, y - t * 0.3, x - t * 0.72, y - t * 0.5 + bal * 0.5); ctx.stroke();
      /* ailes membraneuses */
      ctx.fillStyle = PG._melange(opts.peau, '#402020', 0.4);
      for (const s of [-1, 1]) {
        ctx.beginPath(); ctx.moveTo(x - t * 0.05, y - t * 0.5);
        ctx.quadraticCurveTo(x + t * 0.1 * s, y - t * 0.95 - battement, x + t * 0.42 * s, y - t * 0.75 - battement);
        ctx.quadraticCurveTo(x + t * 0.2 * s, y - t * 0.55, x - t * 0.05, y - t * 0.5);
        ctx.fill();
      }
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.42, t * 0.36, t * 0.2, 0, 0, Math.PI * 2); ctx.fill();
      /* cou + tête */
      ctx.beginPath(); ctx.moveTo(x + t * 0.28, y - t * 0.48);
      ctx.quadraticCurveTo(x + t * 0.44, y - t * 0.6, x + t * 0.5, y - t * 0.72); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x + t * 0.54, y - t * 0.76, t * 0.12, t * 0.08, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = opts.detail || '#f0d040';
      ctx.beginPath(); ctx.arc(x + t * 0.58, y - t * 0.78, Math.max(1, t * 0.03), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'serpent': {
      ctx.strokeStyle = opts.peau; ctx.lineWidth = Math.max(1.5, t * 0.12);
      ctx.beginPath(); ctx.moveTo(x - t * 0.4, y - t * 0.05);
      for (let k = 0; k <= 8; k++) {
        const px = x - t * 0.4 + (t * 0.8 * k) / 8;
        const py = y - t * 0.05 + Math.sin(P * 1.5 + k * 0.9) * t * 0.08;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x + t * 0.44, y - t * 0.05 + Math.sin(P * 1.5 + 7.2) * t * 0.08 - t * 0.05, t * 0.1, t * 0.07, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'insecte': {
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.2, t * 0.24, t * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PG._assombri(opts.peau, 0.6); ctx.lineWidth = Math.max(0.8, t * 0.05);
      for (let k = 0; k < 3; k++) { /* six pattes */
        for (const s of [-1, 1]) {
          ctx.beginPath(); ctx.moveTo(x - t * 0.1 + k * t * 0.1, y - t * 0.2);
          ctx.lineTo(x - t * 0.16 + k * t * 0.1 + Math.sin(P * 3 + k) * t * 0.03, y);
          ctx.stroke();
          void s;
        }
      }
      ctx.fillStyle = opts.detail || '#0c0c14';
      ctx.beginPath(); ctx.arc(x + t * 0.22, y - t * 0.22, t * 0.07, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'fantome': {
      ctx.globalAlpha = 0.75;
      ctx.fillStyle = opts.peau;
      ctx.beginPath();
      ctx.moveTo(x - t * 0.22, y - t * 0.1);
      ctx.quadraticCurveTo(x - t * 0.22, y - t * 0.85, x, y - t * 0.85);
      ctx.quadraticCurveTo(x + t * 0.22, y - t * 0.85, x + t * 0.22, y - t * 0.1);
      for (let k = 0; k <= 4; k++) /* bas ondulant */
        ctx.lineTo(x + t * 0.22 - (t * 0.44 * k) / 4, y - t * 0.1 + Math.sin(P * 2 + k) * t * 0.05);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#0c0c14';
      ctx.beginPath(); ctx.arc(x - t * 0.07, y - t * 0.6, Math.max(0.8, t * 0.035), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + t * 0.07, y - t * 0.6, Math.max(0.8, t * 0.035), 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'crabe': {
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.ellipse(x, y - t * 0.2, t * 0.28, t * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = PG._assombri(opts.peau, 0.7); ctx.lineWidth = Math.max(1, t * 0.06);
      for (const s of [-1, 1]) { /* pinces */
        ctx.beginPath(); ctx.moveTo(x + s * t * 0.22, y - t * 0.24);
        ctx.lineTo(x + s * t * 0.38, y - t * 0.34); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + s * t * 0.42, y - t * 0.36, t * 0.06, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = '#0c0c14';
      ctx.beginPath(); ctx.arc(x - t * 0.06, y - t * 0.32, Math.max(0.8, t * 0.03), 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + t * 0.06, y - t * 0.32, Math.max(0.8, t * 0.03), 0, Math.PI * 2); ctx.fill();
      break;
    }
    default: { /* humanoïde : le plus détaillé */
      const tt = t * 0.9;
      /* jambes (balancement inverse, boiterie si blessé) */
      ctx.strokeStyle = PG._assombri(opts.vetement, 0.6); ctx.lineWidth = Math.max(1, tt * 0.13);
      ctx.beginPath(); ctx.moveTo(x - tt * 0.08, y - tt * 0.38); ctx.lineTo(x - tt * 0.08 + bal, y); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + tt * 0.08, y - tt * 0.38); ctx.lineTo(x + tt * 0.08 + bal2, y); ctx.stroke();
      /* torse : vêtement à la couleur du royaume */
      ctx.fillStyle = opts.vetement;
      ctx.beginPath();
      ctx.roundRect ? ctx.roundRect(x - tt * 0.18, y - tt * 0.78, tt * 0.36, tt * 0.44, tt * 0.1)
                    : ctx.rect(x - tt * 0.18, y - tt * 0.78, tt * 0.36, tt * 0.44);
      ctx.fill();
      /* bras (balancement opposé aux jambes) */
      ctx.strokeStyle = opts.peau; ctx.lineWidth = Math.max(1, tt * 0.1);
      ctx.beginPath(); ctx.moveTo(x - tt * 0.18, y - tt * 0.72); ctx.lineTo(x - tt * 0.26, y - tt * 0.4 - bal); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + tt * 0.18, y - tt * 0.72); ctx.lineTo(x + tt * 0.26, y - tt * 0.4 - bal2); ctx.stroke();
      /* tête (plus grosse chez l'enfant) */
      const enfant = (opts.enfant !== undefined) ? opts.enfant : false;
      const rTete = tt * (enfant ? 0.24 : 0.17);
      const cyTete = y - tt * 0.95;
      ctx.fillStyle = opts.peau;
      ctx.beginPath(); ctx.arc(x, cyTete, rTete, 0, Math.PI * 2); ctx.fill();
      /* cheveux (grisent avec l'âge) */
      ctx.fillStyle = opts.cheveux;
      ctx.beginPath(); ctx.arc(x, cyTete - rTete * 0.25, rTete * 0.95, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
      /* yeux */
      if (tt >= 7) {
        ctx.fillStyle = '#14141c';
        ctx.beginPath(); ctx.arc(x - rTete * 0.32, cyTete, Math.max(0.7, rTete * 0.14), 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + rTete * 0.32, cyTete, Math.max(0.7, rTete * 0.14), 0, Math.PI * 2); ctx.fill();
      }
      /* arme visible */
      if (opts.arme && opts.arme !== 'armure' && tt >= 5) {
        ctx.save();
        ctx.translate(x + tt * 0.28, y - tt * 0.4 - bal2);
        ctx.rotate(-0.5 + Math.sin(P) * 0.08);
        if (opts.arme === 'arc') {
          ctx.strokeStyle = '#8a5a2a'; ctx.lineWidth = Math.max(1, tt * 0.06);
          ctx.beginPath(); ctx.arc(0, 0, tt * 0.2, -1.2, 1.2); ctx.stroke();
        } else if (opts.arme === 'baton') {
          ctx.strokeStyle = '#8a5ad0'; ctx.lineWidth = Math.max(1, tt * 0.07);
          ctx.beginPath(); ctx.moveTo(0, tt * 0.15); ctx.lineTo(0, -tt * 0.45); ctx.stroke();
          ctx.fillStyle = '#c0a0f0';
          ctx.beginPath(); ctx.arc(0, -tt * 0.48, tt * 0.06, 0, Math.PI * 2); ctx.fill();
        } else { /* épée, lance, hache */
          ctx.strokeStyle = '#b8b8c0'; ctx.lineWidth = Math.max(1, tt * 0.07);
          const long = opts.arme === 'lance' ? tt * 0.6 : tt * 0.42;
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -long); ctx.stroke();
          if (opts.arme === 'hache') {
            ctx.fillStyle = '#9aa0a8';
            ctx.beginPath(); ctx.arc(0, -long, tt * 0.09, -1.5, 1.5); ctx.fill();
          }
        }
        ctx.restore();
      } else if (opts.arme === 'armure' && tt >= 5) { /* armure : plastron clair */
        ctx.fillStyle = 'rgba(200,205,215,0.8)';
        ctx.fillRect(x - tt * 0.16, y - tt * 0.74, tt * 0.32, tt * 0.3);
      }
      break;
    }
  }
};

/* ---------- Bâtiments et bannières (légèrement adoucis) ---------- */
PG.dessinerBatiment = function (ctx, type, x, y, taille) {
  const t = taille;
  if (type === 'mur') {
    ctx.fillStyle = '#9a9a92';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(x, y, t, t * 0.6, t * 0.1) : ctx.rect(x, y, t, t * 0.6);
    ctx.fill();
    ctx.fillStyle = '#78786f';
    ctx.fillRect(x, y + t * 0.6, t, t * 0.4);
    return;
  }
  const haut = type === 'maison' ? t * 1.4 : t * 1.0;
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(x - t * 0.35, y + t - haut * 0.6, t * 0.8, haut * 0.6);
  /* toit en pente lisse */
  ctx.fillStyle = '#a04a30';
  ctx.beginPath();
  ctx.moveTo(x - t * 0.5, y + t - haut * 0.58);
  ctx.lineTo(x - t * 0.05, y + t - haut);
  ctx.lineTo(x + t * 0.55, y + t - haut * 0.58);
  ctx.closePath();
  ctx.fill();
  if (type === 'maison') {
    ctx.fillStyle = '#e8d060';
    ctx.fillRect(x - t * 0.1, y + t - haut * 0.4, t * 0.22, t * 0.22);
  }
};

PG.dessinerBanniere = function (ctx, x, y, taille, couleur, emoji) {
  const t = taille;
  ctx.strokeStyle = '#50402a';
  ctx.lineWidth = Math.max(1, t * 0.1);
  ctx.beginPath(); ctx.moveTo(x - t * 0.4, y - t * 1.6); ctx.lineTo(x - t * 0.4, y + t * 0.2); ctx.stroke();
  ctx.fillStyle = couleur;
  /* drapeau flottant (courbe animée légère) */
  const flot = Math.sin(performance.now() / 500 + x) * t * 0.05;
  ctx.beginPath();
  ctx.moveTo(x - t * 0.4, y - t * 1.6);
  ctx.quadraticCurveTo(x - t * 0.1, y - t * 1.62 + flot, x + t * 0.15, y - t * 1.5 + flot);
  ctx.lineTo(x + t * 0.15, y - t * 1.2 + flot);
  ctx.quadraticCurveTo(x - t * 0.1, y - t * 1.12, x - t * 0.4, y - t * 1.2);
  ctx.closePath();
  ctx.fill();
};
