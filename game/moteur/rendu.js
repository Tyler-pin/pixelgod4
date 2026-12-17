/* ============================================================
   PixelGod — Rendu Canvas 2D
   Technique : un canvas hors écran de 1 pixel par tuile est tenu
   à jour (uniquement les tiles "sales"), puis blitté avec un zoom
   sans lissage → rapide même en 2048×2048. Les entités sont
   dessinées par-dessus, avec culling par la vue.
   ============================================================ */
window.PG = window.PG || {};

/* Couleur complète d'une tuile : même formule que remplirImageCarte
   (eau par profondeur + glace, relief, fertilité). Renvoie [r, g, b]. */
PG.couleurTileRGB = function (carte, i, x, y) {
  const t = PG.TERRAINS[carte.terrain[i]];
  const alt = carte.altitude, l = carte.l;
  const v = ((x * 73856093) ^ (y * 19349663)) & 0xffff;
  const d = ((v & 15) - 8) * 2.2;
  const base = (v & 16) ? t.rgb1 : t.rgb2;
  let r = base[0] + d, g = base[1] + d, b = base[2] + d;
  if (t.eau) {
    const prof = (carte.eau[i] / 255);
    const sol = Math.max(0, 1 - prof * 2.4);
    r = prof < 0.3 ? 120 - prof * 160 : prof < 0.6 ? 72 - (prof - 0.3) * 130 : 42 - (prof - 0.6) * 55;
    g = prof < 0.3 ? 200 - prof * 260 : prof < 0.6 ? 122 - (prof - 0.3) * 110 : 88 - (prof - 0.6) * 90;
    b = prof < 0.3 ? 200 - prof * 60 : prof < 0.6 ? 170 - (prof - 0.3) * 70 : 150 - (prof - 0.6) * 100;
    r = r * (1 - sol * 0.55) + (base[0] + d) * (sol * 0.55);
    g = g * (1 - sol * 0.55) + (base[1] + d) * (sol * 0.55);
    b = b * (1 - sol * 0.55) + (base[2] + d) * (sol * 0.55);
    const froid = 0.18 - carte.temp[i] / 255;
    if (froid > 0) {
      const k = Math.min(0.85, froid * 4.5);
      r = r * (1 - k) + 215 * k; g = g * (1 - k) + 232 * k; b = b * (1 - k) + 245 * k;
    }
  } else {
    if (x > 0 && y > 0) {
      const o = ((alt[i - l - 1] - alt[i]) / 255) * 1.8;
      if (o > -0.28) {
        const k = o > 0.28 ? 1.28 : 1 + o;
        r *= k; g *= k; b *= k;
      } else { r *= 0.72; g *= 0.72; b *= 0.72; }
    }
    if (t.fertile > 0.3 && carte.fert[i] < 90) {
      const k = Math.min(0.7, (90 - carte.fert[i]) / 90);
      r = r * (1 - k) + 178 * k; g = g * (1 - k) + 152 * k; b = b * (1 - k) + 110 * k;
    }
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
    /* lissage bilinéaire : le terrain s'affiche en dégradés continus,
       plus aucun effet « gros pixels » */
    ctx.imageSmoothingEnabled = true;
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

    /* effets de réalisme (désactivables, dépendent de la qualité) */
    this.dessinerEmpreintes(ctx, m, vx, vy, vw, vh, t);
    this.dessinerVagues(ctx, m, vx, vy, vw, vh, t);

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

    /* cycle jour/nuit : voile sombre + fenêtres et feux des villages */
    this.dessinerJourNuit(ctx, m, vx, vy, vw, vh, t, W, H);
  },

  /* ---------- Effets de réalisme ---------- */

  /* Vagues : mousse blanche animée le long des côtes + rides de vent.
     La liste des tuiles de côte est recalculée en arrière-plan. */
  dessinerVagues(ctx, m, vx, vy, vw, vh, t) {
    const R = PG.parametres;
    if (!R.vagues || R.qualite === 'faible' || t < 1.5) return;
    const carte = m.carte;
    const maintenant = performance.now();
    if (!this._cotes || maintenant - (this._cotesAge || 0) > 3000) {
      this._cotesAge = maintenant;
      const cotes = [];
      const cap = R.qualite === 'elevee' ? 30000 : 12000;
      const pas = Math.max(1, Math.ceil(carte.l * carte.h / 400000));
      for (let y = 1; y < carte.h - 1; y += pas) {
        for (let x = 1; x < carte.l - 1; x += pas) {
          const i = y * carte.l + x;
          if (PG.TERRAINS[carte.terrain[i]].eau) continue;
          const bordEau = PG.TERRAINS[carte.terrain[i - 1]].eau || PG.TERRAINS[carte.terrain[i + 1]].eau ||
            PG.TERRAINS[carte.terrain[i - carte.l]].eau || PG.TERRAINS[carte.terrain[i + carte.l]].eau;
          if (bordEau) cotes.push(i);
          if (cotes.length >= cap) break;
        }
        if (cotes.length >= cap) break;
      }
      this._cotes = cotes;
    }
    const intensite = R.vagues;
    const vent = (R.vent ?? 1);
    const phase = maintenant / 1000;
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    for (const i of this._cotes) {
      const x = i % carte.l, y = (i / carte.l) | 0;
      if (x < vx - 1 || x > vx + vw + 1 || y < vy - 1 || y > vy + vh + 1) continue;
      /* la mousse monte et descend sur la plage (oscillation lente) */
      const v = Math.sin(phase * 1.6 * intensite + i * 0.7) * 0.5 + 0.5;
      if (v < 0.45) continue;
      ctx.globalAlpha = 0.25 + v * 0.45 * intensite;
      const px = (x - vx) * t, py = (y - vy) * t;
      ctx.fillRect(px, py, Math.max(1.5, t), Math.max(1, t * 0.35));
    }
    ctx.globalAlpha = 1;
  },

  /* Traces de pas dans le sable, qui s'estompent avec le temps */
  dessinerEmpreintes(ctx, m, vx, vy, vw, vh, t) {
    if (!PG.parametres.empreintes || !m.empreintes || !m.empreintes.length) return;
    const carte = m.carte;
    ctx.fillStyle = 'rgba(60,40,20,0.5)';
    for (const e of m.empreintes) {
      const x = e.i % carte.l, y = (e.i / carte.l) | 0;
      if (x < vx || x > vx + vw || y < vy || y > vy + vh) continue;
      const age = (m.tick - e.t) / 900;
      ctx.globalAlpha = 0.45 * (1 - age);
      ctx.fillRect((x - vx) * t, (y - vy) * t, Math.max(1, t * 0.2), Math.max(1, t * 0.2));
    }
    ctx.globalAlpha = 1;
  },

  /* Voile de nuit bleuté + halos chauds aux villages la nuit */
  dessinerJourNuit(ctx, m, vx, vy, vw, vh, t, W, H) {
    const R = PG.parametres;
    if (!R.jourNuit) return;
    const heure = PG.heureDuMonde(m);
    /* nuit maximale autour de 0.75 (minuit), jour clair autour de 0.25 */
    const nuit = Math.max(0, Math.cos((heure - 0.25) * Math.PI * 2) * 0.5 + 0.5); /* 1 = midi, 0 = minuit */
    const obscurite = (1 - nuit) * 0.5;
    if (obscurite > 0.03) {
      ctx.fillStyle = `rgba(8,12,40,${obscurite.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      /* lumières des villages : feux et fenêtres */
      if (R.qualite !== 'faible' && t >= 2) {
        for (const v of m.villages) {
          if (v.x < vx - 4 || v.x > vx + vw + 4 || v.y < vy - 4 || v.y > vy + vh + 4) continue;
          const px = (v.x - vx) * t, py = (v.y - vy) * t;
          const halo = Math.max(6, t * 3) * (0.9 + Math.sin(performance.now() / 400 + v.id) * 0.08);
          const grd = ctx.createRadialGradient(px, py, 1, px, py, halo);
          grd.addColorStop(0, `rgba(255,190,90,${(0.5 * obscurite / 0.5).toFixed(2)})`);
          grd.addColorStop(1, 'rgba(255,190,90,0)');
          ctx.fillStyle = grd;
          ctx.fillRect(px - halo, py - halo, halo * 2, halo * 2);
        }
      }
    }
  }
};

/* Remplit une ImageData avec toutes les tuiles — boucle optimisée
   sans allocation. Couleurs réalistes :
   - eau : dégradé par profondeur (turquoise → bleu profond → noir),
     le fond marin transparaît dans l'eau claire, glace si froid ;
   - terre : relief ombré (lumière du nord-ouest) + sol mort/pauvre
     délavé selon la fertilité réelle de la tuile. */
PG.remplirImageCarte = function (carte, img) {
  const data = img.data, T = PG.TERRAINS;
  const ter = carte.terrain, alt = carte.altitude, l = carte.l, h = carte.h;
  const eau = carte.eau, fert = carte.fert, temp = carte.temp;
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
        /* profondeur (0..1) : mélange turquoise → bleu → noir */
        const prof = (eau[i] / 255);
        const sol = Math.max(0, 1 - prof * 2.4); /* fond visible en eau claire */
        /* palette de profondeur : 4 paliers interpolés */
        r = prof < 0.3 ? 120 - prof * 160 : prof < 0.6 ? 72 - (prof - 0.3) * 130 : 42 - (prof - 0.6) * 55;
        g = prof < 0.3 ? 200 - prof * 260 : prof < 0.6 ? 122 - (prof - 0.3) * 110 : 88 - (prof - 0.6) * 90;
        b = prof < 0.3 ? 200 - prof * 60 : prof < 0.6 ? 170 - (prof - 0.3) * 70 : 150 - (prof - 0.6) * 100;
        /* le fond marin transparaît dans l'eau claire */
        r = r * (1 - sol * 0.55) + (base[0] + d) * (sol * 0.55);
        g = g * (1 - sol * 0.55) + (base[1] + d) * (sol * 0.55);
        b = b * (1 - sol * 0.55) + (base[2] + d) * (sol * 0.55);
        /* gel : froid → glace claire bleutée */
        const froid = 0.18 - temp[i] / 255;
        if (froid > 0) {
          const k = Math.min(0.85, froid * 4.5);
          r = r * (1 - k) + 215 * k; g = g * (1 - k) + 232 * k; b = b * (1 - k) + 245 * k;
        }
      } else {
        /* pente : éclairage venant du nord-ouest */
        if (x > 0 && y > 0) {
          const o = ((alt[i - l - 1] - alt[i]) / 255) * 1.8;
          if (o > -0.28) {
            const k = o > 0.28 ? 1.28 : 1 + o;
            r *= k; g *= k; b *= k;
          } else { r *= 0.72; g *= 0.72; b *= 0.72; }
        }
        /* sol mort (fertilité réelle basse) : terre craquelée délavée */
        if (t.fertile > 0.3 && fert[i] < 90) {
          const k = Math.min(0.7, (90 - fert[i]) / 90);
          r = r * (1 - k) + 178 * k; g = g * (1 - k) + 152 * k; b = b * (1 - k) + 110 * k;
        }
      }
      const j = i * 4;
      data[j] = r < 0 ? 0 : r > 255 ? 255 : r;
      data[j + 1] = g < 0 ? 0 : g > 255 ? 255 : g;
      data[j + 2] = b < 0 ? 0 : b > 255 ? 255 : b;
      data[j + 3] = 255;
    }
  }
};
