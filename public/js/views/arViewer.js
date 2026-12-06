/**
 * VISOR DE REALIDAD AUMENTADA 3D REAL (Módulo A — Gabriel)
 * Integra cámara real WebRTC (getUserMedia, con respaldo geodésico 360° si no
 * hay cámara), brújula interactiva (0..360° + pitch), telemetría espacial en vivo
 * vía PostgreSQL CC-03 (fn_calcular_distancia_3d_m) y motor de proyección 3D.
 */
window.ArViewer = {
  stream: null,
  animId: null,
  canvas: null,
  video: null,
  anchors: [],
  userPos: { lat: 10.511300, lon: -66.912200, alt: 1.70 },
  camera: { heading: 0, pitch: 4 },
  spinning: true,
  spinAngle: 0,
  lastClickRegions: [],

  stop() {
    if (this.animId) {
      cancelAnimationFrame(this.animId);
      this.animId = null;
    }
    this.stopCamera();
  },

  stopCamera() {
    if (this.stream) {
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    }
    if (this.video) this.video.srcObject = null;
    const badge = document.getElementById('arCamStatus') || document.getElementById('mockArCamBadge');
    if (badge) badge.textContent = 'Horizonte Geodésico 360°';
  },

  async startCamera() {
    const badge = document.getElementById('arCamStatus') || document.getElementById('mockArCamBadge');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      if (badge) badge.textContent = 'WebRTC no disponible en este navegador — usando Horizonte 360°';
      return;
    }
    try {
      this.stopCamera();
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      if (this.video) {
        this.video.srcObject = this.stream;
        await this.video.play();
      }
      if (badge) badge.textContent = 'Cámara real WebRTC activa sobre HUD 3D';
    } catch (err) {
      if (badge) badge.textContent = `Cámara sin hardware/permiso (${err.name}) — usando Horizonte 360°`;
    }
  },

  useDeviceGPS(onMove) {
    if (!navigator.geolocation) {
      ApiClient.showAlert('Tu navegador no soporta Geolocalización GPS.', true);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        // Verificar si cae en Venezuela (RE-03); si está fuera, informar claramente
        if (lat < 0.6 || lat > 12.5 || lon < -73.4 || lon > -59.8) {
          ApiClient.showAlert(`Tu GPS actual (${lat.toFixed(4)}, ${lon.toFixed(4)}) está fuera del rango geodésico VE (RE-03); usa un preset de hito.`, true);
          return;
        }
        onMove(lat.toFixed(6), lon.toFixed(6), pos.coords.altitude ? pos.coords.altitude.toFixed(2) : '1.70');
      },
      (err) => ApiClient.showAlert(`No se pudo obtener GPS: ${err.message}`, true)
    );
  },

  setSceneData(anchors = [], userPos = null) {
    this.anchors = anchors || [];
    if (userPos) this.userPos = userPos;
  },

  bearingDeg(lat1, lon1, lat2, lon2) {
    const toRad = (d) => (d * Math.PI) / 180;
    const f1 = toRad(lat1);
    const f2 = toRad(lat2);
    const dl = toRad(lon2 - lon1);
    const y = Math.sin(dl) * Math.cos(f2);
    const x = Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  },

  // Mallas 3D vectoriales parametrizadas por cada RECURSO_3D de PostgreSQL
  buildMesh(codRecurso) {
    const box = (cx, cy, cz, sx, sy, sz, color) => {
      const x0 = cx - sx / 2, x1 = cx + sx / 2;
      const y0 = cy - sy / 2, y1 = cy + sy / 2;
      const z0 = cz - sz / 2, z1 = cz + sz / 2;
      const v = [
        [x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0],
        [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]
      ];
      const f = [
        [0, 1, 2, 3], [4, 5, 6, 7],
        [0, 1, 5, 4], [2, 3, 7, 6],
        [0, 3, 7, 4], [1, 2, 6, 5]
      ];
      return { v, f, color };
    };

    const code = String(codRecurso || '').toUpperCase();
    if (code.includes('PANTEON')) {
      return [
        box(0, 0.1, 0, 2.2, 1.0, 1.2, 'rgba(14, 165, 233, 0.36)'),
        box(-0.75, 1.05, 0, 0.45, 1.2, 0.45, 'rgba(56, 189, 248, 0.45)'),
        box(0.75, 1.05, 0, 0.45, 1.2, 0.45, 'rgba(56, 189, 248, 0.45)'),
        box(0, 1.0, 0, 0.7, 0.9, 0.7, 'rgba(250, 204, 21, 0.42)')
      ];
    }
    if (code.includes('ALTAMIR')) {
      return [
        box(0, -0.7, 0, 1.3, 0.35, 1.3, 'rgba(56, 189, 248, 0.35)'),
        box(0, 0.5, 0, 0.38, 2.2, 0.38, 'rgba(14, 165, 233, 0.50)')
      ];
    }
    if (code.includes('MUKUMBA')) {
      return [
        box(0, 0.9, 0, 1.8, 0.12, 0.12, 'rgba(244, 63, 94, 0.55)'),
        box(0, 0.15, 0, 1.15, 0.95, 0.85, 'rgba(251, 191, 36, 0.48)')
      ];
    }
    if (code.includes('BOLIVAR')) {
      return [
        box(0, -0.5, 0, 1.4, 0.8, 1.4, 'rgba(148, 163, 184, 0.45)'),
        box(0, 0.45, 0, 0.55, 1.1, 0.95, 'rgba(234, 179, 8, 0.48)')
      ];
    }
    if (code.includes('LLOVIZN')) {
      return [
        box(-0.5, 0.3, 0, 0.8, 1.4, 0.7, 'rgba(34, 197, 94, 0.40)'),
        box(0.45, -0.2, 0.1, 0.9, 0.8, 0.9, 'rgba(6, 182, 212, 0.50)')
      ];
    }
    return [
      box(0, 0, 0, 1.4, 1.4, 1.4, 'rgba(34, 211, 238, 0.42)'),
      box(0, 0.95, 0, 0.8, 0.5, 0.8, 'rgba(250, 204, 21, 0.38)')
    ];
  },

  rotatePoint([x, y, z], rx, ry, rz) {
    // Yaw (Y)
    let x1 = x * Math.cos(ry) + z * Math.sin(ry);
    let z1 = -x * Math.sin(ry) + z * Math.cos(ry);
    let y1 = y;
    // Pitch (X)
    const y2 = y1 * Math.cos(rx) - z1 * Math.sin(rx);
    const z2 = y1 * Math.sin(rx) + z1 * Math.cos(rx);
    // Roll (Z)
    const x3 = x1 * Math.cos(rz) - y2 * Math.sin(rz);
    const y3 = x1 * Math.sin(rz) + y2 * Math.cos(rz);
    return [x3, y3, z2];
  },

  mount(canvasId, videoId) {
    this.canvas = document.getElementById(canvasId);
    this.video = document.getElementById(videoId);
    if (!this.canvas) return;

    const resize = () => {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      this.canvas.width = Math.max(320, Math.round(rect.width || 392));
      this.canvas.height = Math.max(320, Math.round(rect.height || 420));
    };
    resize();

    if (this.animId) cancelAnimationFrame(this.animId);

    const draw = () => {
      if (!this.canvas) return;
      const ctx = this.canvas.getContext('2d');
      const w = this.canvas.width;
      const h = this.canvas.height;
      ctx.clearRect(0, 0, w, h);

      // Si no hay cámara WebRTC activa, pintar cielo/horizonte geodésico 360°
      const horizonY = h * 0.52 + (this.camera.pitch * 3.2);
      if (!this.stream) {
        const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
        sky.addColorStop(0, '#091529');
        sky.addColorStop(1, '#1e3a5f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, horizonY);

        const ground = ctx.createLinearGradient(0, horizonY, 0, h);
        ground.addColorStop(0, '#0f172a');
        ground.addColorStop(1, '#020617');
        ctx.fillStyle = ground;
        ctx.fillRect(0, horizonY, w, h - horizonY);

        // Retícula perspectiva del suelo
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.18)';
        ctx.lineWidth = 1;
        for (let i = -6; i <= 6; i++) {
          ctx.beginPath();
          ctx.moveTo(w / 2 + i * 24, horizonY);
          ctx.lineTo(w / 2 + i * 165, h);
          ctx.stroke();
        }
      }

      // Barra de Brújula Superior
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.fillRect(0, 0, w, 34);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.beginPath();
      ctx.moveTo(0, 34);
      ctx.lineTo(w, 34);
      ctx.stroke();

      const fovDeg = 72;
      const pxPerDeg = w / fovDeg;
      ctx.font = 'bold 11px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      const dirs = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SO', 270: 'O', 315: 'NO' };
      for (let d = 0; d < 360; d += 15) {
        let delta = ((d - this.camera.heading + 540) % 360) - 180;
        if (Math.abs(delta) <= fovDeg / 2 + 6) {
          const tx = w / 2 + delta * pxPerDeg;
          ctx.fillStyle = dirs[d] ? '#38bdf8' : '#cbd5e1';
          ctx.fillRect(tx - 0.5, dirs[d] ? 18 : 24, 1.5, dirs[d] ? 12 : 6);
          ctx.fillText(dirs[d] || `${d}°`, tx, 14);
        }
      }

      // Retícula central de puntería
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 16, 0, Math.PI * 2);
      ctx.stroke();

      if (this.spinning) this.spinAngle += 0.012;
      this.lastClickRegions = [];

      // Proyectar cada anclaje dentro del radio_act de PostgreSQL
      this.anchors.forEach((a) => {
        const b = this.bearingDeg(this.userPos.lat, this.userPos.lon, Number(a.latitud_anc), Number(a.longitud_anc));
        const deltaDeg = ((b - this.camera.heading + 540) % 360) - 180;
        if (Math.abs(deltaDeg) > fovDeg / 2 + 18) return;

        const dist = Math.max(2.2, Number(a.distancia_euclidiana_3d_m || 12));
        const screenX = w / 2 + deltaDeg * pxPerDeg;
        const altDiff = Number(a.altitud_suelo || 2) - Number(this.userPos.alt || 1.7);
        const screenY = horizonY - (altDiff / dist) * 420;
        const scale = (360 / dist) * Number(a.escala_vis || 1);

        const rx = ((Number(a.inclinacion || 0) - this.camera.pitch) * Math.PI) / 180;
        const ry = ((Number(a.azimut || 0) * Math.PI) / 180) + this.spinAngle;
        const rz = (Number(a.rotacion || 0) * Math.PI) / 180;

        const parts = this.buildMesh(a.cod_recurso);
        const faces = [];
        parts.forEach((part) => {
          const rotV = part.v.map((pt) => this.rotatePoint(pt, rx, ry, rz));
          part.f.forEach((idxs) => {
            const pts = idxs.map((idx) => {
              const [px, py, pz] = rotV[idx];
              const depth = Math.max(0.8, 5.2 + pz);
              const f = (scale * 3.8) / depth;
              return { x: screenX + px * f, y: screenY - py * f, z: depth };
            });
            const avgZ = pts.reduce((acc, p) => acc + p.z, 0) / pts.length;
            faces.push({ pts, avgZ, color: part.color });
          });
        });

        faces.sort((m, n) => n.avgZ - m.avgZ);
        faces.forEach((face) => {
          ctx.beginPath();
          face.pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
          ctx.closePath();
          ctx.fillStyle = face.color;
          ctx.fill();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.4;
          ctx.stroke();
        });

        // Etiqueta flotante RA del Anclaje (compacta en pantalla móvil vertical)
        const shortName = w < 460 ? String(a.hito || '').split('—')[0].split('(')[0].trim().slice(0, 18) : a.hito;
        const label = w < 460 ? `${shortName} · ${a.cod_recurso} (${dist.toFixed(1)}m)` : `${a.hito} • ${a.cod_recurso} (${dist.toFixed(1)} m)`;
        ctx.font = w < 460 ? 'bold 10px Segoe UI, sans-serif' : 'bold 12px Segoe UI, sans-serif';
        const tw = ctx.measureText(label).width + 14;
        const lx = Math.max(8, Math.min(w - tw - 8, screenX - tw / 2));
        const ly = Math.max(w < 460 ? 132 : 42, screenY - scale * 1.15 - 28);
        ctx.fillStyle = 'rgba(2, 132, 199, 0.90)';
        ctx.fillRect(lx, ly, tw, 20);
        ctx.fillStyle = '#fff';
        ctx.textAlign = 'left';
        ctx.fillText(label, lx + 7, ly + 14);

        this.lastClickRegions.push({ x: lx, y: ly, w: tw, h: 48, anchor: a });
      });

      if (!this.anchors.length) {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.font = '14px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Ningún anclaje RA dentro del radio efectivo desde esta coordenada GPS.', w / 2, h / 2 - 28);
      }

      // Radar Minimap (ubicado debajo del HUD superior en pantallas verticales)
      const rx0 = w < 460 ? w - 50 : w - 64;
      const ry0 = w < 460 ? 174 : 90;
      const rRad = w < 460 ? 34 : 44;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
      ctx.beginPath();
      ctx.arc(rx0, ry0, rRad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Cono FOV
      const radH = ((this.camera.heading - 90) * Math.PI) / 180;
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.beginPath();
      ctx.moveTo(rx0, ry0);
      ctx.arc(rx0, ry0, rRad - 2, radH - 0.55, radH + 0.55);
      ctx.closePath();
      ctx.fill();
      this.anchors.forEach((a) => {
        const b = (this.bearingDeg(this.userPos.lat, this.userPos.lon, Number(a.latitud_anc), Number(a.longitud_anc)) - 90) * (Math.PI / 180);
        const normD = Math.min(1, Number(a.distancia_euclidiana_3d_m || 10) / Math.max(10, Number(a.radio_act || 30)));
        const px = rx0 + Math.cos(b) * (normD * (rRad - 6));
        const py = ry0 + Math.sin(b) * (normD * (rRad - 6));
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      this.animId = requestAnimationFrame(draw);
    };
    this.animId = requestAnimationFrame(draw);
  }
};
