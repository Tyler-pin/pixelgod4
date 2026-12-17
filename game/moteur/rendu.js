/* ============================================================
   PixelGod — Rendu Canvas 2D
   Technique : un canvas hors écran de 1 pixel par tuile est tenu
   à jour (uniquement les tiles "sales"), puis blitté avec un zoom
   sans lissage → rapide même en 2048×2048. Les entités sont
   dessinées par-dessus, avec culling par la vue.
   ============================================================ */
window.PG = window.PG || {};

/* Couleur complète d'une tuile : texture + profondeur d'eau + relief.
   Doit donner EXACTEMENT la même couleur que remplirImageCarte :
   elle sert aux mises à jour tuile par tuile (flushSales) entre
   deux remplissages complets. Renvoie [r, g, b]. */
PG.couleurTileRGB = function (carte, i, x, y) {
  const t = PG.TERRAINS[carte.terrain[i]];
  const alt = carte.altitude, l = carte.l;
  const v = ((x * 73856093) ^ (y * 19349663)) & 0xffff;
  const d = ((v & 15) - 8) * 2.2;
  const base = (v & 16) ? t.rgb1 : t.rgb2;
  let r = base[0] + d, g = base[1] + d, b = base[2] + d;
  if (t.eau) {
    /* profondeur : plus c'est bas, plus c'est sombre et bleu */
    const o = 0.55 + (alt[i] / 255) * 0.6;
    r *= o; g *= o; b = Math.min(255, b * (o + 0.08));
  } else if (x > 0 && y > 0) {
    /* pente : éclairage venant du nord-ouest */
    const o = ((alt[i - l - 1] - alt[i]) / 255) * 1.8;
    if (o > -0.28) {
      const k = o > 0.28 ? 1.28 : 1 + o;
      r *= k; g *= k; b *= k;
    } else { r *= 0.72; g *= 0.72; b *= 0.72; }
  }
  return [
    r < 0 ? 0 : r > 255 ? 255 : r,
    g < 0 ? 0 : g > 255 ? 255 : g,
    b < 0 ? 0 : b > 255 ? 255 : b
  ];
};

PG.Rendu = {
  init(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.mondeCanvas = document.createElement('canvas');
    this.mondeCtx = this.mondeCanvas.getContext('2d');
    this.claimsCanvas = document.createElement('canvas');
    this.claimsCtx = this.claimsCanvas.getContext('2d');
    this.derniereCarte = null;
  },

  /* Prépare les canvas hors écran pour une carte donnée */
  preparer(carte) {
    if (this.derniereCarte === carte) return;
    this.derniereCarte = carte;
    this.mondeCanvas.width = carte.l; this.mondeCanvas.height = carte.h;
    this.claimsCanvas.width = carte.l; this.claimsCanvas.height = carte.h;
    /* premier remplissage complet (boucle optimisée, sans allocation) */
    const img = this.mondeCtx.createImageData(carte.l, carte.h);
    PG.remplirImageCarte(carte, img);
    this.mondeCtx.putImageData(img, 0, 0);
    carte.sales.clear();
  },

  /* Met à jour uniquement les tiles sales */
  flushSales(carte) {
    if (!carte.sales.size) return;
    /* on repeint tile par tile (fillRect 1px, suffisant) */
    for (const i of carte.sales) {
      const x = i % carte.l, y = (i / carte.l) | 0;
      const [r, g, b] = PG.couleurTileRGB(carte, i, x, y);
      this.mondeCtx.fillStyle = `rgb(${r},${g},${b})`;
      this.mondeCtx.fillRect(x, y, 1, 1);
    }
    carte.sales.clear();
    /* les frontières ne sont rechargées que si les claims ont changé */
    if (carte.claimsChange) { this._claimsSale = true; carte.claimsChange = false; }
  },

  /* Redessine l'overlay des frontières de royaumes */
  flushClaims(carte) {
    if (!this._claimsSale) return;
    this._claimsSale = false;
    this.claimsCtx.clearRect(0, 0, carte.l, carte.h);
    if (!PG.parametres.frontieres) return;
    const couleurs = {};
    for (const r of PG.monde.royaumes) couleurs[r.id + 1] = r.couleur;
    for (let y = 0; y < carte.h; y++) {
      for (let x = 0; x < carte.l; x++) {
        const c = carte.claims[y * carte.l + x];
        if (!c) continue;
        this.claimsCtx.fillStyle = couleurs[c] || '#888888';
        this.claimsCtx.fillRect(x, y, 1, 1);
      }
    }
  },

  /* Rendu complet d'une frame */
  dessiner() {
    const m = PG.monde, cam = PG.camera, carte = m.carte;
    if (!carte) return;
    this.preparer(carte);
    this.flushSales(carte);
    this.flushClaims(carte);
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0a0a12';
    ctx.fillRect(0, 0, W, H);

    /* portion du monde visible */
    const vx = cam.x - W / (2 * cam.zoom), vy = cam.y - H / (2 * cam.zoom);
    const vw = W / cam.zoom, vh = H / cam.zoom;
    const sx = Math.max(0, Math.floor(vx)), sy = Math.max(0, Math.floor(vy));
    const sw = Math.min(carte.l - sx, Math.ceil(vw) + 1), sh = Math.min(carte.h - sy, Math.ceil(vh) + 1);
    if (sw > 0 && sh > 0) {
      ctx.drawImage(this.mondeCanvas, sx, sy, sw, sh,
        (sx - vx) * cam.zoom, (sy - vy) * cam.zoom, sw * cam.zoom, sh * cam.zoom);
      /* frontières (translucides) */
      ctx.globalAlpha = 0.28;
      ctx.drawImage(this.claimsCanvas, sx, sy, sw, sh,
        (sx - vx) * cam.zoom, (sy - vy) * cam.zoom, sw * cam.zoom, sh * cam.zoom);
      ctx.globalAlpha = 1;
    }

    const t = cam.zoom;

    /* incendies */
    ctx.fillStyle = '#ff9030';
    for (const i of m.feu.keys()) {
      const x = i % carte.l, y = (i / carte.l) | 0;
      if (x >= sx && x < sx + sw && y >= sy && y < sy + sh)
        ctx.fillRect((x - vx) * t, (y - vy) * t, t, t);
    }

    /* bâtiments et bannières des villages (si assez zoomé) */
    if (t >= 2) {
      for (const v of m.villages) {
        const r = m.royaume(v.royaume);
        if (v.x + v.rayon < vx || v.x - v.rayon > vx + vw || v.y + v.rayon < vy || v.y - v.rayon > vy + vh) continue;
        for (const b of v.batiments) PG.dessinerBatiment(ctx, b.type, (b.x - vx) * t, (b.y - vy) * t, t);
        if (t >= 4) PG.dessinerBanniere(ctx, (v.x - vx) * t + t * 0.4, (v.y - vy) * t, t, r ? r.couleur : '#fff', r ? r.banniere : '🏳️');
        /* étiquette du village (nom + royaume) */
        if (t >= 5) {
          ctx.font = `600 ${Math.round(Math.min(16, t * 1.6))}px sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(0,0,0,0.55)';
          const texte = `${r ? r.banniere + ' ' : ''}${v.nom}`;
          const largeur = ctx.measureText(texte).width + 8;
          ctx.fillRect((v.x - vx) * t - largeur / 2, (v.y - vy) * t - t * 2.9, largeur, t * 1.1 + 4);
          ctx.fillStyle = '#f0e8d0';
          ctx.fillText(texte, (v.x - vx) * t, (v.y - vy) * t - t * 1.95);
          ctx.textAlign = 'left';
        }
        if (t >= 8 && v.hp < 100) {
          ctx.fillStyle = '#301010';
          ctx.fillRect((v.x - vx) * t - t, (v.y - vy) * t - t * 2.2, t * 2, Math.max(2, t * 0.2));
          ctx.fillStyle = '#d04040';
          ctx.fillRect((v.x - vx) * t - t, (v.y - vy) * t - t * 2.2, t * 2 * (v.hp / 100), Math.max(2, t * 0.2));
        }
      }
    }

    /* créatures : toujours visibles (taille minimale à l'écran) */
    if (t >= 2) {
      const marge = 2;
      for (const c of m.creatures) {
        if (c.x < vx - marge || c.x > vx + vw + marge || c.y < vy - marge || c.y > vy + vh + marge) continue;
        PG.dessinerCreature(ctx, c, Math.max(t, 5));
      }
    } else {
      /* très dézoomé : points de couleur lisibles */
      const taillePoint = Math.max(1.5, t * 1.5);
      for (const c of m.creatures) {
        if (c.x < vx || c.x > vx + vw || c.y < vy || c.y > vy + vh) continue;
        ctx.fillStyle = c.hero ? '#ffd700' : (PG.especeParId(c.esp)?.couleur || '#ffffff');
        ctx.fillRect((c.x - vx) * t - taillePoint / 2, (c.y - vy) * t - taillePoint / 2, taillePoint, taillePoint);
      }
    }

    /* grille de tiles (option) */
    if (PG.parametres.grille && t >= 6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = sx; x <= sx + sw; x++) { ctx.moveTo((x - vx) * t, 0); ctx.lineTo((x - vx) * t, H); }
      for (let y = sy; y <= sy + sh; y++) { ctx.moveTo(0, (y - vy) * t); ctx.lineTo(W, (y - vy) * t); }
      ctx.stroke();
    }

    /* sélection : créature suivie par l'inspecteur */
    if (PG.selection && PG.selection.type === 'creature') {
      const c = PG.selection.ref;
      if (c && m.creatures.includes(c)) {
        ctx.strokeStyle = '#ffd700';
        ctx.lineWidth = 2;
        ctx.strokeRect((c.x - vx) * t - t * 0.6, (c.y - vy) * t - t * 0.6, t * 1.2, t * 1.2);
      }
    }

    /* curseur de pinceau */
    if (PG.outilActif && PG.souris && PG.souris.dans) {
      const r = (PG.taillePinceau / 2) * t;
      const mx = (PG.souris.x - vx) * t, my = (PG.souris.y - vy) * t;
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(mx - r, my - r, r * 2, r * 2);
    }
  }
};

/* Remplit une ImageData avec toutes les tuiles (texture, ombrage du
   relief, profondeur d'eau) — boucle optimisée sans allocation. */
PG.remplirImageCarte = function (carte, img) {
  const data = img.data, T = PG.TERRAINS;
  const ter = carte.terrain, alt = carte.altitude, l = carte.l, h = carte.h;
  for (let y = 0; y < h; y++) {
    const ligne = y * l;
    for (let x = 0; x < l; x++) {
      const i = ligne + x;
      const t = T[ter[i]];
      const v = ((x * 73856093) ^ (y * 19349663)) & 0xffff;
      const base = (v & 16) ? t.rgb1 : t.rgb2;
      const d = ((v & 15) - 8) * 2.2;
      let r = base[0] + d, g = base[1] + d, b = base[2] + d;
      if (t.eau) {
        /* profondeur : plus c'est bas, plus c'est sombre et bleu */
        const o = 0.55 + (alt[i] / 255) * 0.6;
        r *= o; g *= o; b = Math.min(255, b * (o + 0.08));
      } else if (x > 0 && y > 0) {
        /* pente : éclairage venant du nord-ouest */
        const o = ((alt[i - l - 1] - alt[i]) / 255) * 1.8;
        if (o > -0.28) {
          const k = o > 0.28 ? 1.28 : 1 + o;
          r *= k; g *= k; b *= k;
        } else { r *= 0.72; g *= 0.72; b *= 0.72; }
      }
      const j = i * 4;
      data[j] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[j + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[j + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      data[j + 3] = 255;
    }
  }
};
