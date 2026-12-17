/* ============================================================
   PixelGod — Mode Globe 3D
   La planète est rendue par projection orthographique par pixel :
   chaque pixel à l'écran est raycast vers la sphère, retrouve
   latitude/longitude, et échantillonne la texture du monde (le
   canvas plat tenu à jour par le moteur). Canvas 2D pur, aucune
   bibliothèque, ~30-60 fps grâce à une résolution interne réduite.

   Contrôles : glisser = tourner le globe, molette = zoomer,
   clic = utiliser l'outil / inspecter (comme en mode Plan).
   ============================================================ */
window.PG = window.PG || {};

PG.Globe = {
  actif: false,
  yaw: 0.4,          /* rotation est-ouest (radians) */
  pitch: 0.35,       /* inclinaison nord-sud (radians) */
  zoom: 1,           /* 0.8 (planète entière) → 6 (approche) */
  zoomMin: 0.8, zoomMax: 6,
  texture: null, texL: 0, texH: 0,
  _ageTexture: 0,
  _interne: null,    /* canvas interne basse résolution */
  _img: null,
  vue: null,         /* {cx, cy, rayon, s} de la dernière frame */

  basculer() {
    this.actif = !this.actif;
    /* met à jour le libellé et l'icône sans détruire la structure du bouton */
    const btn = document.getElementById('btn-globe');
    if (btn) {
      btn.classList.toggle('actif', this.actif);
      const txt = btn.querySelector('.txt');
      if (txt) txt.textContent = this.actif ? 'Plan' : 'Globe';
      const img = btn.querySelector('img.ico-img');
      if (img) {
        img.src = PG.iconeURL(this.actif ? 'carte' : 'monde', 16);
        img.alt = this.actif ? 'Plan' : 'Globe';
      }
    }
    const mini = document.getElementById('minimap');
    if (mini) mini.style.display = this.actif ? 'none' : '';
    PG.notifier(this.actif
      ? 'Mode Globe : glissez pour tourner, molette pour zoomer.'
      : 'Mode Plan : vue à plat précise.');
    this.construireTexture(true);
  },

  /* Texture = le canvas plat (avec relief ombré), rafraîchie ~2 s */
  construireTexture(force = false) {
    const m = PG.monde;
    if (!m || !m.carte) return;
    const maintenant = performance.now();
    if (!force && this.texture && maintenant - this._ageTexture < 2000) return;
    PG.Rendu.preparer(m.carte);
    PG.Rendu.flushSales(m.carte);
    const carte = m.carte;
    const img = PG.Rendu.mondeCtx.getImageData(0, 0, carte.l, carte.h);
    this.texture = new Uint32Array(img.data.buffer);
    this.texL = carte.l; this.texH = carte.h;
    this._ageTexture = maintenant;
  },

  /* Rendu d'une frame du globe */
  dessiner() {
    const m = PG.monde;
    if (!m || !m.carte) return;
    this.construireTexture();
    if (!this.texture) return;
    const canvas = PG.Rendu.canvas, ctx = PG.Rendu.ctx;
    const W = canvas.width, H = canvas.height;

    /* résolution interne réduite pour la fluidité */
    const s = Math.min(1, 860 / Math.max(W, H));
    const W2 = Math.max(64, Math.round(W * s)), H2 = Math.max(64, Math.round(H * s));
    if (!this._interne) this._interne = document.createElement('canvas');
    const inter = this._interne;
    if (inter.width !== W2 || inter.height !== H2) {
      inter.width = W2; inter.height = H2;
      this._img = inter.getContext('2d').createImageData(W2, H2);
    }
    const img = this._img;
    const data = new Uint32Array(img.data.buffer);

    const rayon = Math.min(W2, H2) * 0.46 * this.zoom;
    const cx = W2 / 2, cy = H2 / 2;
    const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);
    const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
    const tex = this.texture, texL = this.texL, texH = this.texH;
    const deuxPi = Math.PI * 2;

    /* lumière : venant du haut-gauche-avant de la vue */
    const Lx = -0.45, Ly = -0.5, Lz = 0.74;

    for (let py = 0; py < H2; py++) {
      const ny = (py - cy) / rayon;
      const ny2 = ny * ny;
      const ligne = py * W2;
      for (let px = 0; px < W2; px++) {
        const nx = (px - cx) / rayon;
        const r2 = nx * nx + ny2;
        if (r2 > 1.12) { /* espace : fond étoilé déterministe */
          data[ligne + px] = (((px * 2654435761) ^ (py * 40503)) & 2047) < 2 ? 0xfff8f0e8 : 0xff12101a;
          continue;
        }
        if (r2 > 1) { /* halo atmosphérique bleuté (format ABGR) */
          data[ligne + px] = 0xff904828;
          continue;
        }
        const nz = Math.sqrt(1 - r2);
        /* vue → monde (inverse des rotations pitch puis yaw) */
        const vy = -ny;
        const wy = vy * cosP + nz * sinP;
        const wz = -vy * sinP + nz * cosP;
        const wx = nx * cosY - wz * sinY;
        const wz2 = nx * sinY + wz * cosY;
        /* latitude/longitude → tuiles (u = x, v = y du monde) */
        const lat = Math.asin(wy > 1 ? 1 : wy < -1 ? -1 : wy);
        let lon = Math.atan2(wx, wz2);
        let u = (lon / deuxPi + 0.5) * texL;
        let v = (0.5 - lat / Math.PI) * texH;
        if (u < 0) u += texL; if (u >= texL) u -= texL;
        if (v < 0) v = 0; if (v >= texH) v = texH - 1;
        const texel = tex[(v | 0) * texL + (u | 0)];
        /* éclairage lambert */
        let ombre = nx * Lx + vy * Ly + nz * Lz;
        ombre = 0.42 + 0.62 * (ombre > 0 ? ombre : 0);
        const r = Math.min(255, (texel & 255) * ombre) | 0;
        const g = Math.min(255, ((texel >> 8) & 255) * ombre) | 0;
        const b = Math.min(255, ((texel >> 16) & 255) * ombre) | 0;
        data[ligne + px] = 0xff000000 | (b << 16) | (g << 8) | r;
      }
    }

    /* blit agrandi (lissé) sur le canvas principal */
    inter.getContext('2d').putImageData(img, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(inter, 0, 0, W, H);
    ctx.imageSmoothingEnabled = false;

    /* mémorise la vue pour les conversions écran ↔ tuiles */
    this.vue = { cx: cx / s, cy: cy / s, rayon: rayon / s, s };

    this.dessinerEntites(ctx);
  },

  /* Créatures et villages projetés sur le globe (face visible) */
  dessinerEntites(ctx) {
    const m = PG.monde;
    if (!m || !this.vue) return;
    const { cx, cy, rayon } = this.vue;
    const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);
    const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
    const proj = (x, y) => {
      const lon = (x / m.carte.l - 0.5) * Math.PI * 2;
      const lat = (0.5 - y / m.carte.h) * Math.PI;
      const wx = Math.cos(lat) * Math.sin(lon), wy = Math.sin(lat), wz = Math.cos(lat) * Math.cos(lon);
      const x1 = wx * cosY + wz * sinY;
      const z1 = -wx * sinY + wz * cosY;
      const y2 = wy * cosP - z1 * sinP;
      const z2 = wy * sinP + z1 * cosP;
      return { sx: cx + x1 * rayon, sy: cy - y2 * rayon, z: z2 };
    };
    /* villages : carrés couleur royaume + nom si très zoomé */
    for (const v of m.villages) {
      const p = proj(v.x, v.y);
      if (p.z < 0.06) continue;
      const r = m.royaume(v.royaume);
      const t = Math.max(3, rayon * 0.012);
      ctx.fillStyle = r ? r.couleur : '#ffffff';
      ctx.fillRect(p.sx - t / 2, p.sy - t / 2, t, t);
      ctx.strokeStyle = 'rgba(0,0,0,0.6)';
      ctx.strokeRect(p.sx - t / 2, p.sy - t / 2, t, t);
      if (rayon > 260) {
        ctx.font = '600 11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillText(v.nom, p.sx + 1, p.sy - t - 4);
        ctx.fillStyle = '#f0e8d0';
        ctx.fillText(v.nom, p.sx, p.sy - t - 5);
        ctx.textAlign = 'left';
      }
    }
    /* créatures : points colorés (taille selon le zoom du globe) */
    const t = PG.clamp(rayon * 0.007, 1.5, 5);
    for (const c of m.creatures) {
      const p = proj(c.x, c.y);
      if (p.z < 0.08) continue;
      ctx.fillStyle = c.hero ? '#ffd700' : (PG.especeParId(c.esp)?.couleur || '#ffffff');
      ctx.fillRect(p.sx - t / 2, p.sy - t / 2, t, t);
    }
  },

  /* Écran → tuiles du monde (null si le clic rate la sphère) */
  ecranVersTuile(sx, sy) {
    const v = this.vue;
    const m = PG.monde;
    if (!v || !m || !m.carte) return null;
    const px = sx * v.s, py = sy * v.s;
    const nx = (px - v.cx) / v.rayon, ny = (py - v.cy) / v.rayon;
    const r2 = nx * nx + ny * ny;
    if (r2 > 1) return null;
    const nz = Math.sqrt(1 - r2);
    const vy = -ny;
    const cosP = Math.cos(this.pitch), sinP = Math.sin(this.pitch);
    const cosY = Math.cos(this.yaw), sinY = Math.sin(this.yaw);
    const wy = vy * cosP + nz * sinP;
    const wz = -vy * sinP + nz * cosP;
    const wx = nx * cosY - wz * sinY;
    const wz2 = nx * sinY + wz * cosY;
    const lat = Math.asin(PG.clamp(wy, -1, 1));
    const lon = Math.atan2(wx, wz2);
    const x = PG.clamp(Math.round((lon / (Math.PI * 2) + 0.5) * m.carte.l), 0, m.carte.l - 1);
    const y = PG.clamp(Math.round((0.5 - lat / Math.PI) * m.carte.h), 0, m.carte.h - 1);
    return { x, y };
  },

  /* Tuiles → écran (pour centrer la vue sur un point) */
  centrerSurTuile(x, y) {
    const m = PG.monde;
    if (!m || !m.carte) return;
    const lon = (x / m.carte.l - 0.5) * Math.PI * 2;
    const lat = (0.5 - y / m.carte.h) * Math.PI;
    this.yaw = -lon;       /* amène le point face à la caméra */
    this.pitch = PG.clamp(-lat, -1.2, 1.2);
  }
};
