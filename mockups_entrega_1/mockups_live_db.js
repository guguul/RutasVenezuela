/**
 * CONECTOR EN VIVO POSTGRESQL 16 PARA INTERFAZ VISUAL (MOCKUPS ENTREGA 1+2)
 * Sincroniza todas las 11 vistas de rutas_venezuela_mockups.html con las APIs MVC:
 *   - Mapa Real de Venezuela (Leaflet + GeoJSON + OSM) con hitos, paradas y trazado de rutas
 *   - Ficha Integral CC-01 dinámica para CADA hito seleccionado (sin datos estáticos)
 *   - Visor RA 3D Real (WebRTC + brújula + CC-03 fn_calcular_distancia_3d_m) en el smartphone mockup
 *   - Sincronización bidireccional: los cambios en http://localhost:3000/ se reflejan aquí
 *     al instante, y los formularios/modales aquí escriben directo en PostgreSQL 16.
 */
window.MockupsLiveDB = {
  role: 'rol_admin_bd',
  token: null,
  actor: null,
  currentView: 'crud-01-split',
  selectedHitoId: 1,
  arPos: { lat: 10.511300, lon: -66.912200, alt: 1.70 },
  catalogs: { estados: [], municipios: [], parroquias: [], categorias: [], recursos: [], paradas: [], hitos: [], vias: [] },
  hitos: [],
  paradas: [],
  rutas: [],
  anclajes: [],
  actoresTab: 'guias',
  lastSyncAt: 0,

  esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  async request(url, opts = {}) {
    const headers = {
      'Content-Type': 'application/json',
      'x-pg-role': this.role,
      ...(opts.headers || {})
    };
    if (this.token) headers.Authorization = `Bearer ${this.token}`;
    const res = await fetch(url, { ...opts, headers });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
      const msg = (data.error && data.error.message) || `Error HTTP ${res.status}`;
      const err = new Error(msg);
      err.status = res.status;
      throw err;
    }
    return data;
  },

  hitoIcon(h) {
    const n = String(h.nombre || '').toLowerCase();
    if (n.includes('catedral') || n.includes('iglesia')) return '⛪';
    if (n.includes('telef') || n.includes('barinitas') || n.includes('mukumbar')) return '🚠';
    if (n.includes('médanos') || n.includes('medanos')) return '🏜️';
    if (n.includes('salto') || n.includes('llovizna')) return '🌊';
    if (n.includes('casa') || n.includes('museo')) return '🏠';
    if (n.includes('plaza') || n.includes('obelis')) return '🗿';
    return '🏛️';
  },

  posterForHito(h, idx = 0) {
    const subtitle = `${h.estado_nombre || h.cod_estado || ''} • ${h.nombre_par || ''}`;
    if (typeof window.makeHitoSvgDataUri === 'function') {
      return window.makeHitoSvgDataUri(h.nombre, subtitle, this.hitoIcon(h), h.id_hito || idx);
    }
    return '';
  },

  badgeEstado(estado) {
    if (estado === 'Operativo' || estado === 'Activa' || estado === 'Optima' || estado === 'Resuelta') {
      return `<span class="status-pill"><span class="dot green"></span> ${this.esc(estado)}</span>`;
    }
    if (estado === 'Restauracion' || estado === 'En mantenimiento' || estado === 'Regular' || estado === 'En Proceso') {
      return `<span class="status-pill"><span class="dot yellow"></span> ${this.esc(estado)}</span>`;
    }
    return `<span class="status-pill" style="color:#b91c1c;"><span class="dot" style="background:#b91c1c;"></span> ${this.esc(estado)}</span>`;
  },

  setStatusPill(ok, text) {
    const el = document.getElementById('mockDbStatus');
    if (!el) return;
    el.className = `live-status-pill ${ok ? '' : 'offline'}`;
    el.textContent = text;
  },

  async init() {
    if (window.location.protocol === 'file:') {
      this.setStatusPill(false, 'Modo Archivo Local (abre http://localhost:3000/mockups/rutas_venezuela_mockups.html)');
      return;
    }

    const roleSel = document.getElementById('mockRoleSelect');
    if (roleSel) {
      roleSel.value = this.role;
      roleSel.onchange = () => {
        this.role = roleSel.value;
        this.refreshAll();
      };
    }

    this.bindStaticHandlers();
    await this.refreshAll();

    // Auto-sincronizar si el usuario regresa desde la consola SQL/MVC en otra pestaña
    window.addEventListener('focus', () => {
      if (Date.now() - this.lastSyncAt > 1800) this.refreshActiveView(true);
    });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && Date.now() - this.lastSyncAt > 1800) this.refreshActiveView(true);
    });
  },

  bindStaticHandlers() {
    // BuscadorSplit
    const btnSearch = document.getElementById('mockBtnSearchHitos');
    if (btnSearch) btnSearch.onclick = () => this.loadSplitHitosAndMap();
    ['mockFilterEstado', 'mockFilterOp'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.onchange = () => this.loadSplitHitosAndMap();
    });
    const qInput = document.getElementById('mockSearchQ');
    if (qInput) qInput.onkeydown = (e) => { if (e.key === 'Enter') this.loadSplitHitosAndMap(); };

    // Regiones en el Mapa
    document.querySelectorAll('[data-vz-region]').forEach((btn) => {
      btn.onclick = () => {
        const reg = (window.VENEZUELA_REGIONS || []).find((r) => r.key === btn.dataset.vzRegion);
        if (reg && window.MapVenezuela) window.MapVenezuela.focusRegion(reg.center, reg.zoom);
      };
    });

    const chkPar = document.getElementById('mockMapShowParadas');
    if (chkPar) {
      chkPar.onchange = () => {
        if (window.MapVenezuela) window.MapVenezuela.toggleParadas(chkPar.checked);
      };
    }

    const rutaMapSel = document.getElementById('mockMapRutaSel');
    if (rutaMapSel) {
      rutaMapSel.onchange = async () => {
        if (!rutaMapSel.value) {
          if (window.MapVenezuela) window.MapVenezuela.drawRouteSequence([]);
          return;
        }
        try {
          const seqRes = await this.request(`/api/modulo-ab/rutas/${rutaMapSel.value}/secuencia`);
          if (window.MapVenezuela) window.MapVenezuela.drawRouteSequence(seqRes.data || []);
        } catch (err) {
          alert(err.message);
        }
      };
    }

    // Modal Crear Hito (sp_registrar_hito_con_horario)
    const mchBtn = document.getElementById('mchSubmitBtn');
    if (mchBtn) {
      mchBtn.onclick = async () => {
        const fb = document.getElementById('mchFeedback');
        const payload = {
          nombre: document.getElementById('mchNombre').value.trim(),
          descripcion: document.getElementById('mchDesc').value.trim() || 'Hito patrimonial registrado desde vista visual.',
          cod_estado: document.getElementById('mchEstado').value,
          nombre_mun: document.getElementById('mchMun').value,
          nombre_par: document.getElementById('mchPar').value,
          cod_cat: document.getElementById('mchCat').value,
          latitud: Number(document.getElementById('mchLat').value),
          longitud: Number(document.getElementById('mchLon').value),
          elevacion: Number(document.getElementById('mchElev').value),
          es_libre_acceso: document.getElementById('mchLibre').value === 'true',
          dia_semana: document.getElementById('mchDia').value,
          hora_apertura: document.getElementById('mchAp').value,
          hora_cierre: document.getElementById('mchCi').value
        };
        try {
          await this.request('/api/modulo-ab/hitos', { method: 'POST', body: JSON.stringify(payload) });
          if (fb) fb.innerHTML = '<span style="color:#008A05;">Hito registrado exitosamente en PostgreSQL.</span>';
          if (typeof window.closeModalCreateHito === 'function') window.closeModalCreateHito();
          await this.refreshAll();
          if (this.hitos.length) this.selectedHitoId = this.hitos[this.hitos.length - 1].id_hito;
        } catch (err) {
          if (fb) fb.innerHTML = `<span style="color:#b91c1c;">${this.esc(err.message)}</span>`;
        }
      };
    }

    // AR Controls
    this.bindArHandlers();

    // Ruta Planner
    const rutaSel = document.getElementById('mockRutaSel');
    if (rutaSel) rutaSel.onchange = () => this.loadRutaDetail(rutaSel.value);
    const btnVerRutaMapa = document.getElementById('mockBtnVerRutaMapa');
    if (btnVerRutaMapa) {
      btnVerRutaMapa.onclick = async () => {
        const idR = document.getElementById('mockRutaSel')?.value || '1';
        window.showView('crud-01-split');
        const mapSel = document.getElementById('mockMapRutaSel');
        if (mapSel) {
          mapSel.value = idR;
          mapSel.dispatchEvent(new Event('change'));
        }
      };
    }
    const seqTipo = document.getElementById('mockSeqTipo');
    if (seqTipo) seqTipo.onchange = () => this.fillSeqNodoOptions();
    const formSeq = document.getElementById('mockFormAddSeq');
    if (formSeq) {
      formSeq.onsubmit = async (e) => {
        e.preventDefault();
        const idRuta = document.getElementById('mockRutaSel')?.value || 1;
        const tipo = document.getElementById('mockSeqTipo').value;
        const val = document.getElementById('mockSeqNodo').value;
        try {
          await this.request(`/api/modulo-ab/rutas/${idRuta}/secuencia`, {
            method: 'POST',
            body: JSON.stringify({
              num_secuencia: Number(document.getElementById('mockSeqNum').value),
              tiempo_escala: Number(formSeq.tiempo_escala.value),
              desnivel_acum: 0,
              id_hito: tipo === 'hito' ? Number(val) : null,
              cod_terminal: tipo === 'parada' ? val : null
            })
          });
          await this.loadRutaDetail(idRuta);
        } catch (err) { alert(err.message); }
      };
    }

    // Actores Tabs & Filters
    const tabGuias = document.getElementById('mockActTabGuias');
    const tabCom = document.getElementById('mockActTabComercios');
    const tabTodos = document.getElementById('mockActTabTodos');
    if (tabGuias) tabGuias.onclick = () => { this.actoresTab = 'guias'; this.loadActoresView(); };
    if (tabCom) tabCom.onclick = () => { this.actoresTab = 'comercios'; this.loadActoresView(); };
    if (tabTodos) tabTodos.onclick = () => { this.actoresTab = 'todos'; this.loadActoresView(); };
    const btnActBus = document.getElementById('mockActBtnBuscar');
    if (btnActBus) btnActBus.onclick = () => this.loadActoresView();

    // Registro Visitante & Verificador Credenciales
    const btnRegVis = document.getElementById('btnRegVisSubmit');
    if (btnRegVis) {
      btnRegVis.onclick = async () => {
        const msg = document.getElementById('mockRegMsg');
        try {
          const r = await this.request('/api/modulo-c/visitantes', {
            method: 'POST',
            body: JSON.stringify({
              email: document.getElementById('regVisEmail').value.trim(),
              clave: document.getElementById('regVisClave').value,
              tipo_doc: document.getElementById('regVisTipoDoc').value,
              num_doc: document.getElementById('regVisDoc').value.trim(),
              nombres: document.getElementById('regVisNom').value.trim(),
              apellidos: document.getElementById('regVisApe').value.trim(),
              pais_origen: document.getElementById('regVisPais').value.trim(),
              idioma_nativo: document.getElementById('regVisIdioma').value,
              telefono_emergencia: document.getElementById('regVisTel').value.trim()
            })
          });
          if (msg) msg.innerHTML = `<div style="background:#dcfce7;color:#166534;padding:10px 14px;border-radius:10px;font-weight:700;">Visitante registrado en PostgreSQL (id_usuario = ${r.id_usuario}) vía sp_registrar_visitante.</div>`;
        } catch (err) {
          if (msg) msg.innerHTML = `<div class="rbac-live-note">${this.esc(err.message)}</div>`;
        }
      };
    }
    const btnVerif = document.getElementById('mockBtnVerifCode');
    if (btnVerif) {
      btnVerif.onclick = async () => {
        const cod = document.getElementById('mockVerifCode').value.trim();
        const out = document.getElementById('mockVerifOut');
        if (!cod) return;
        try {
          const res = await this.request(`/api/modulo-c/credenciales/${encodeURIComponent(cod)}/verificar`);
          const d = res.data;
          out.innerHTML = `<div style="background:#dcfce7;color:#166534;padding:10px;border-radius:8px;"><strong>${this.esc(d.codigo_verificacion)}</strong> • Estado: <strong>${this.esc(d.estado_actual)}</strong> (${this.esc(d.motivo)}) • Valida desde ${String(d.fecha_hora_visita || '').slice(0, 16)}</div>`;
        } catch (err) {
          out.innerHTML = `<div class="rbac-live-note">${this.esc(err.message)}</div>`;
        }
      };
    }

    // Auth Login
    const btnLogin = document.getElementById('auth-btn-login');
    if (btnLogin) {
      btnLogin.onclick = async () => {
        const msg = document.getElementById('auth-status-msg');
        const activoBtn = document.querySelector('[id^="auth-tab-"][style*="2px solid"]');
        const mapActor = { 'auth-tab-turista': 'Visitante', 'auth-tab-guias': 'Guia', 'auth-tab-comercio': 'Comercio', 'auth-tab-publico': 'Institucion' };
        const tipo_actor = activoBtn ? (mapActor[activoBtn.id] || 'Guia') : 'Guia';
        const raw = document.getElementById('auth-input-id').value.trim();
        const [identificador, identificador2] = raw.split('/').map((x) => x.trim());
        const clave = document.getElementById('auth-input-pass').value;
        try {
          const res = await this.request('/api/modulo-c/sesion', {
            method: 'POST',
            body: JSON.stringify({ tipo_actor, identificador, identificador2: identificador2 || null, clave })
          });
          this.token = res.token;
          this.actor = res.actor;
          this.role = res.actor.rol_bd;
          const roleSel = document.getElementById('mockRoleSelect');
          if (roleSel) roleSel.value = this.role;
          if (msg) msg.innerHTML = `<span style="color:#008A05;">Sesión iniciada: ${this.esc(res.actor.nombre_mostrar)} (${this.esc(res.actor.rol_bd)})</span>`;
          await this.refreshAll();
        } catch (err) {
          if (msg) msg.innerHTML = `<span style="color:#b91c1c;">${this.esc(err.message)}</span>`;
        }
      };
    }

    // Módulo D: Buscador + Modal Prórroga + Modal Nueva Incidencia
    const incSearch = document.getElementById('mockDIncSearch');
    if (incSearch) incSearch.oninput = () => this.loadModuloD();

    const prorSubmit = document.getElementById('modal-pror-submit');
    if (prorSubmit) {
      prorSubmit.onclick = async () => {
        const num = document.getElementById('modal-pror-inc').value.trim();
        const msg = document.getElementById('modal-pror-msg');
        try {
          await this.request(`/api/modulo-d/incidencias/${encodeURIComponent(num)}/prorrogas`, {
            method: 'POST',
            body: JSON.stringify({
              nueva_fecha_resol: document.getElementById('modal-pror-fecha').value,
              justificacion: document.getElementById('modal-pror-just').value.trim()
            })
          });
          if (msg) msg.innerHTML = '<span style="color:#008A05;">Prórroga registrada mediante sp_solicitar_prorroga_incidencia.</span>';
          if (typeof window.closeModalProrroga === 'function') window.closeModalProrroga();
          await this.loadModuloD();
        } catch (err) {
          if (msg) msg.innerHTML = `<span style="color:#b91c1c;">${this.esc(err.message)}</span>`;
        }
      };
    }

    const formNewInc = document.getElementById('mockFormNewInc');
    if (formNewInc) {
      formNewInc.onsubmit = async (e) => {
        e.preventDefault();
        const fd = Object.fromEntries(new FormData(e.target).entries());
        try {
          await this.request('/api/modulo-d/incidencias', {
            method: 'POST',
            body: JSON.stringify({ ...fd, id_usuario_reportante: 1, id_via: null })
          });
          document.getElementById('modal-new-incidencia').style.display = 'none';
          e.target.reset();
          await this.loadModuloD();
        } catch (err) { alert(err.message); }
      };
    }
  },

  bindArHandlers() {
    const camBtn = document.getElementById('mockArBtnCam');
    const camOffBtn = document.getElementById('mockArBtnCamOff');
    const gpsBtn = document.getElementById('mockArBtnGPS');
    const autoBtn = document.getElementById('mockArBtnAutoLook');
    const hSlider = document.getElementById('mockArHeading');
    const pSlider = document.getElementById('mockArPitch');
    const presetSel = document.getElementById('mockArPresetSel');

    if (camBtn) camBtn.onclick = () => window.ArViewer?.startCamera();
    if (camOffBtn) camOffBtn.onclick = () => window.ArViewer?.stopCamera();
    if (gpsBtn) {
      gpsBtn.onclick = () => window.ArViewer?.useDeviceGPS((la, lo, al) => {
        this.arPos = { lat: Number(la), lon: Number(lo), alt: Number(al) || 1.70 };
        this.runCC03Live(true);
      });
    }
    if (autoBtn) autoBtn.onclick = () => this.runCC03Live(true);
    if (hSlider) {
      hSlider.oninput = (e) => {
        if (window.ArViewer) window.ArViewer.camera.heading = Number(e.target.value);
        const hv = document.getElementById('mockArHeadingVal');
        if (hv) hv.textContent = `${e.target.value}°`;
      };
    }
    if (pSlider) {
      pSlider.oninput = (e) => {
        if (window.ArViewer) window.ArViewer.camera.pitch = Number(e.target.value);
        const pv = document.getElementById('mockArPitchVal');
        if (pv) pv.textContent = `${e.target.value}°`;
      };
    }
    if (presetSel) {
      presetSel.onchange = () => {
        if (!presetSel.value) return;
        const [la, lo] = presetSel.value.split(',').map(Number);
        this.arPos = { lat: la, lon: lo, alt: 1.70 };
        this.runCC03Live(true);
      };
    }
    document.querySelectorAll('[data-ar-step]').forEach((btn) => {
      btn.onclick = () => {
        const d = 0.000045;
        if (btn.dataset.arStep === 'N') this.arPos.lat += d;
        if (btn.dataset.arStep === 'S') this.arPos.lat -= d;
        if (btn.dataset.arStep === 'E') this.arPos.lon += d;
        if (btn.dataset.arStep === 'O') this.arPos.lon -= d;
        this.runCC03Live(false);
      };
    });
  },

  async onViewChange(viewId) {
    this.currentView = viewId;
    if (viewId !== 'crud-02-ar' && window.ArViewer) window.ArViewer.stop();
    await this.refreshActiveView(true);
  },

  async refreshActiveView(skipCatalogs = false) {
    if (window.location.protocol === 'file:') return;
    if (!skipCatalogs) await this.loadCatalogs();
    const v = this.currentView;
    if (v === 'crud-01-split') {
      await this.loadSplitHitosAndMap();
      setTimeout(() => window.MapVenezuela?.map?.invalidateSize(), 100);
    } else if (v === 'crud-01-detail') {
      await this.loadHitoDetail(this.selectedHitoId);
    } else if (v === 'crud-02-ar') {
      await this.loadArView();
    } else if (v === 'crud-03-rutas') {
      await this.loadRutasView();
    } else if (v === 'crud-04-transporte') {
      await this.loadTransporteView();
    } else if (v === 'reportes-tab') {
      await this.loadReportesTab();
    } else if (v === 'crud-05-actores') {
      await this.loadActoresView();
    } else if (v === 'crud-05-registro') {
      await this.loadRegistroYCreds();
    } else if (v === 'rep-05-comercial') {
      await this.loadRep05();
    } else if (v === 'auth-login') {
      const rc = document.getElementById('authRadarCount');
      if (rc) rc.textContent = `(${this.hitos.length || 11} Hitos Georreferenciados en PostgreSQL)`;
    } else if (v === 'modulo-d-incidencias') {
      await this.loadModuloD();
    }
    this.lastSyncAt = Date.now();
  },

  async refreshAll() {
    try {
      await this.loadCatalogs();
      await this.refreshActiveView(true);
      this.setStatusPill(true, `🟢 PostgreSQL 16 (${this.hitos.length || this.catalogs.hitos.length} Hitos · ${this.role})`);
    } catch (err) {
      this.setStatusPill(false, `⚠️ Sin conexión PostgreSQL (${err.message})`);
    }
  },

  async loadCatalogs() {
    try {
      const [catRes, rutRes] = await Promise.all([
        this.request('/api/modulo-ab/catalogos'),
        this.request('/api/modulo-ab/rutas?limit=50').catch(() => ({ data: [] }))
      ]);
      this.catalogs = catRes.data || this.catalogs;
      this.rutas = rutRes.data || [];

      const estFilter = document.getElementById('mockFilterEstado');
      if (estFilter) {
        const cur = estFilter.value;
        estFilter.innerHTML = '<option value="">Toda Venezuela (Todos los Estados)</option>' +
          (this.catalogs.estados || []).map((e) => `<option value="${this.esc(e.cod_estado)}">${this.esc(e.cod_estado)} — ${this.esc(e.nombre)}</option>`).join('');
        estFilter.value = cur;
      }

      const mapRutaSel = document.getElementById('mockMapRutaSel');
      if (mapRutaSel) {
        const curR = mapRutaSel.value;
        mapRutaSel.innerHTML = '<option value="">Trazar Ruta en Mapa...</option>' +
          this.rutas.map((r) => `<option value="${r.id_ruta}">#${r.id_ruta} ${this.esc(r.nombre_ruta)}</option>`).join('');
        mapRutaSel.value = curR;
      }

      this.populateCreateHitoModalSelects();
      this.fillSeqNodoOptions();
    } catch {
      // rol_anonimo o sin conexión
    }
  },

  populateCreateHitoModalSelects() {
    const estEl = document.getElementById('mchEstado');
    const munEl = document.getElementById('mchMun');
    const parEl = document.getElementById('mchPar');
    const catEl = document.getElementById('mchCat');
    if (!estEl || !munEl || !parEl || !catEl) return;

    const ests = this.catalogs.estados || [];
    if (!estEl.options.length && ests.length) {
      estEl.innerHTML = ests.map((e) => `<option value="${this.esc(e.cod_estado)}">${this.esc(e.cod_estado)} — ${this.esc(e.nombre)}</option>`).join('');
    }
    catEl.innerHTML = (this.catalogs.categorias || []).map((c) => `<option value="${this.esc(c.cod_cat)}">${this.esc(c.nombre_cat)}</option>`).join('');

    const fillPar = () => {
      const list = (this.catalogs.parroquias || []).filter((p) => p.cod_estado === estEl.value && p.nombre_mun === munEl.value);
      parEl.innerHTML = list.map((p) => `<option value="${this.esc(p.nombre_par)}">${this.esc(p.nombre_par)}</option>`).join('');
    };
    const fillMun = () => {
      const list = (this.catalogs.municipios || []).filter((m) => m.cod_estado === estEl.value);
      munEl.innerHTML = list.map((m) => `<option value="${this.esc(m.nombre_mun)}">${this.esc(m.nombre_mun)}</option>`).join('');
      fillPar();
    };
    estEl.onchange = fillMun;
    munEl.onchange = fillPar;
    fillMun();
  },

  // --------------------------------------------------------------------------
  // VISTA 1: EXPLORADOR HITOS + MAPA REAL DE VENEZUELA
  // --------------------------------------------------------------------------
  async loadSplitHitosAndMap() {
    const grid = document.getElementById('mockCardsGrid');
    const countEl = document.getElementById('mockHitosCount');
    if (!grid) return;

    const q = document.getElementById('mockSearchQ')?.value || '';
    const cod_estado = document.getElementById('mockFilterEstado')?.value || '';
    const estado_op = document.getElementById('mockFilterOp')?.value || '';

    try {
      const qs = new URLSearchParams({ limit: 100, sortBy: 'id_hito', sortDir: 'ASC', q, cod_estado, estado_op }).toString();
      const [hRes, pRes, evRes] = await Promise.all([
        this.request(`/api/modulo-ab/hitos?${qs}`),
        this.request('/api/modulo-ab/paradas').catch(() => ({ data: [] })),
        this.request('/api/modulo-d/evaluaciones-cc08').catch(() => ({ data: [] }))
      ]);

      this.hitos = hRes.data || [];
      this.paradas = pRes.data || [];
      const ratingByHito = {};
      (evRes.data || []).forEach((r) => {
        if (r.destino_evaluado) {
          ratingByHito[r.destino_evaluado] = r;
        }
      });

      if (countEl) {
        countEl.textContent = `${this.hitos.length} Hitos Reales en PostgreSQL (${this.paradas.length} Paradas Intermodales)`;
      }

      grid.innerHTML = this.hitos.length
        ? this.hitos.map((h, i) => {
          const rat = ratingByHito[`Hito: ${h.nombre}`];
          const stars = rat ? `★ ${rat.promedio_estrellas} (${rat.total_resenas_verificadas})` : 'Sin reseñas';
          return `
            <div class="listing-card" onclick="MockupsLiveDB.openHitoDetail(${h.id_hito})">
              <div class="card-img-box">
                <img src="${this.posterForHito(h, i)}" alt="${this.esc(h.nombre)}">
                <span class="card-badge">#${h.id_hito} · ${this.esc(h.estado_nombre || h.cod_estado)}</span>
                <button class="btn-quick-ar" onclick="event.stopPropagation(); MockupsLiveDB.openHitoInAR(${h.id_hito})">✨ 3D RA</button>
              </div>
              <div class="card-details">
                <div class="card-row-title">
                  <span class="card-title">${this.esc(h.nombre)}</span>
                  <span style="font-size: 12px; font-weight: 700;">${stars}</span>
                </div>
                <div class="card-loc">${this.esc(h.estado_nombre)} • ${this.esc(h.nombre_mun)} • ${this.esc(h.nombre_par)}</div>
                <div class="card-coords-tag">Lat: ${h.latitud} | Long: ${h.longitud} | Alt: ${h.elevacion}m</div>
                <div class="card-footer-row">
                  ${this.badgeEstado(h.estado_op)}
                  <span style="font-weight: 800; font-size: 12px;">${h.es_libre_acceso ? 'Acceso Libre' : 'Pase Digital'}</span>
                </div>
              </div>
            </div>`;
        }).join('')
        : '<div class="rbac-live-note" style="grid-column:1/-1;">Ningún hito coincide con los filtros actuales.</div>';

      if (window.MapVenezuela) {
        window.MapVenezuela.init('mockVenezuelaMap', {
          hitos: this.hitos,
          paradas: this.paradas,
          onSelectHito: (idHito) => this.openHitoDetail(idHito)
        });
        const showPar = document.getElementById('mockMapShowParadas')?.checked !== false;
        window.MapVenezuela.toggleParadas(showPar);
      }
      this.setStatusPill(true, `🟢 PostgreSQL 16 (${this.hitos.length} Hitos · ${this.role})`);
    } catch (err) {
      grid.innerHTML = `<div class="rbac-live-note" style="grid-column:1/-1;">RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div>`;
    }
  },

  async openHitoDetail(idHito) {
    this.selectedHitoId = Number(idHito);
    window.showView('crud-01-detail');
  },

  // --------------------------------------------------------------------------
  // VISTA 2: CC-01 FICHA INTEGRAL DINAMICA DEL HITO SELECCIONADO
  // --------------------------------------------------------------------------
  async loadHitoDetail(idHito) {
    const box = document.getElementById('mockDetailContainer');
    if (!box) return;
    const targetId = Number(idHito || (this.hitos[0]?.id_hito) || 1);

    try {
      const res = await this.request(`/api/modulo-ab/hitos/${targetId}/ficha-cc01`);
      const d = res.data;
      const allHitos = this.catalogs.hitos?.length ? this.catalogs.hitos : this.hitos;

      const poster = this.posterForHito({ id_hito: d.id_hito, nombre: d.nombre_hito, estado_nombre: d.estado, nombre_par: d.nombre_par }, d.id_hito);
      const thumb1 = window.makeHitoSvgDataUri(`Geodesia ${d.elevacion} m`, `${d.latitud}, ${d.longitud}`, '📐', d.id_hito + 1);
      const thumb2 = window.makeHitoSvgDataUri(d.nombre_mun, `${d.nombre_par} • ${d.estado}`, '🗺️', d.id_hito + 2);
      const thumb3 = window.makeHitoSvgDataUri(`${(d.anclajes_ra || []).length} Anclajes RA`, d.categorias || 'Patrimonio', '📱', d.id_hito + 3);
      const thumb4 = window.makeHitoSvgDataUri(`${(d.paradas_inmediatas || []).length} Paradas ≤500m`, `${(d.rutas_detalle || []).length} Rutas CC-01`, '🚌', d.id_hito + 4);

      const horariosHtml = (d.horarios || []).length
        ? d.horarios.map((h) => `<div><strong>${this.esc(h.dia_semana)}:</strong> ${String(h.hora_apertura).slice(0, 5)} – ${String(h.hora_cierre).slice(0, 5)}</div>`).join('')
        : `<div>${d.secciones_restringidas?.horarios ? 'Restringido por RBAC' : 'Horario continuo / sin restricción registrada'}</div>`;

      const rutasHtml = (d.rutas_detalle || []).length
        ? d.rutas_detalle.map((r) => `
            <div style="border: 1px solid var(--border-color); border-radius: 12px; padding: 14px; display: flex; justify-content: space-between; align-items: center; gap: 10px;">
              <div>
                <div style="font-weight: 800; font-size: 15px;">#${r.id_ruta} ${this.esc(r.nombre_ruta)} (${this.esc(r.tipo_ruta)})</div>
                <div style="font-size: 13px; color: var(--text-muted);">Dificultad: ${this.esc(r.dificultad)} • Escala en hito: ${r.tiempo_escala} min</div>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <span style="background: var(--blue-light); color: var(--blue); font-weight: 800; font-size: 12px; padding: 4px 10px; border-radius: 6px;">Paso #${r.num_secuencia}</span>
                <button class="btn-secondary" style="padding: 6px 10px; font-size: 11px;" onclick="MockupsLiveDB.openRutaFromDetail(${r.id_ruta})">Ver Secuencia</button>
              </div>
            </div>`).join('')
        : '<div style="color:var(--text-muted);font-size:13px;">Este hito aún no pertenece a una secuencia de ruta.</div>';

      const eventosHtml = (d.eventos || []).length
        ? d.eventos.map((e) => `<div style="padding:8px 0;border-bottom:1px solid var(--border-light);"><strong>${this.esc(e.nom_evento)}</strong> (${String(e.fecha_inicio).slice(0, 10)} al ${String(e.fecha_fin).slice(0, 10)})<div style="font-size:12px;color:var(--text-muted);">${this.esc(e.descripcion || '')}</div></div>`).join('')
        : `<div style="font-size:13px;color:var(--text-muted);">${d.secciones_restringidas?.eventos ? 'Sección restringida por rol activo.' : 'Sin eventos culturales programados.'}</div>`;

      const paradasHtml = (d.paradas_inmediatas || []).length
        ? d.paradas_inmediatas.map((p) => `<div style="padding:6px 0;border-bottom:1px solid var(--border-light);">🚌 <strong>${this.esc(p.nombre_parada)}</strong> (<code>${this.esc(p.cod_terminal)}</code>) • ${this.esc(p.modalidad)} • <strong>${p.distancia_metros} m</strong> • ${p.accesibilidad ? 'PMR ✓' : 'Sin PMR'}</div>`).join('')
        : '<div style="font-size:13px;color:var(--text-muted);">Sin paradas registradas a ≤ 500 m.</div>';

      const anclajesHtml = (d.anclajes_ra || []).length
        ? d.anclajes_ra.map((a) => `<div style="padding:6px 0;border-bottom:1px solid var(--border-light);">🥽 Anclaje #${a.num_anclaje}: <code>${this.esc(a.cod_recurso)}</code> (${this.esc(a.formato)}) • Radio ${a.radio_act} m • Azimut ${a.azimut}°</div>`).join('')
        : `<div style="font-size:13px;color:var(--text-muted);">${d.secciones_restringidas?.anclajes_ra ? 'Restringido por RBAC' : 'Sin anclajes RA configurados aún.'}</div>`;

      const serviciosHtml = (d.servicios_parroquia || []).length
        ? d.servicios_parroquia.map((s) => `<div style="padding:6px 0;border-bottom:1px solid var(--border-light);">🏪 <strong>${this.esc(s.nombre_servicio)}</strong> (${this.esc(s.razon_social)}) — Bs. ${s.precio_referencial_bs} (${s.descuento_pct_con_pase}% desc. con pase)</div>`).join('')
        : '<div style="font-size:13px;color:var(--text-muted);">Sin comercios aliados registrados en esta parroquia.</div>';

      box.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:16px;flex-wrap:wrap;">
          <button class="btn-secondary" style="padding:7px 14px;font-size:12px;" onclick="showView('crud-01-split')">← Volver al Mapa de Venezuela</button>
          <div style="display:flex;gap:8px;align-items:center;">
            <label style="font-size:12px;font-weight:700;color:var(--text-muted);">Cambiar Hito CC-01:</label>
            <select id="mockDetailHitoSel" style="padding:7px 12px;border:1px solid var(--border-color);border-radius:10px;font-size:13px;font-weight:700;">
              ${allHitos.map((x) => `<option value="${x.id_hito}" ${Number(x.id_hito) === Number(d.id_hito) ? 'selected' : ''}>#${x.id_hito} ${this.esc(x.nombre)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="detail-header">
          <div style="font-size: 13px; color: var(--primary); font-weight: 800; text-transform: uppercase; margin-bottom: 4px;">
            Trazabilidad CC-01 • Ficha Integral de Hito #${d.id_hito} (PostgreSQL en Vivo)
          </div>
          <h1 class="detail-title">${this.esc(d.nombre_hito)}</h1>
          <div class="detail-actions-bar">
            <span style="color: var(--text-muted);">
              📍 Parroquia ${this.esc(d.nombre_par)}, Municipio ${this.esc(d.nombre_mun)}, ${this.esc(d.estado)} • Categorías: <strong>${this.esc(d.categorias)}</strong>
            </span>
            <div>${this.badgeEstado(d.estado_op)}</div>
          </div>
        </div>

        <div class="gallery-grid">
          <div class="gallery-item gallery-main"><img src="${poster}" alt="${this.esc(d.nombre_hito)}"></div>
          <div class="gallery-item"><img src="${thumb1}" alt="Geodesia"></div>
          <div class="gallery-item"><img src="${thumb2}" alt="Territorio"></div>
          <div class="gallery-item"><img src="${thumb3}" alt="Anclajes RA"></div>
          <div class="gallery-item"><img src="${thumb4}" alt="Transporte"></div>
        </div>

        <div class="detail-layout-columns">
          <div>
            <h2 style="font-size: 20px; font-weight: 800; margin-bottom: 12px;">Ficha Técnica y Atributos Relacionales</h2>
            <p style="color: var(--text-muted); line-height: 1.6; margin-bottom: 20px;">${this.esc(d.descripcion || 'Sin descripción registrada.')}</p>

            <div class="data-pill-box">
              <div style="font-weight: 800; font-size: 13px; margin-bottom: 8px; color: var(--primary);">
                📍 Topología Espacial 3D (Coordenadas Reales PostgreSQL)
              </div>
              <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; font-size: 13px;">
                <div><strong>Latitud:</strong> ${d.latitud}</div>
                <div><strong>Longitud:</strong> ${d.longitud}</div>
                <div><strong>Elevación:</strong> ${d.elevacion} m.s.n.m.</div>
              </div>
            </div>

            ${d.reputacion ? `<div class="data-pill-box" style="background:#FFFBEB;border-color:#FDE68A;"><strong>⭐ Reputación Verificada (CC-08):</strong> ${d.reputacion.promedio_estrellas} / 5.0 ★ • Seguridad Percibida: ${d.reputacion.promedio_seguridad} / 5.0 ★ (${d.reputacion.total_verificadas} reseñas verificadas)</div>` : ''}

            <div style="border-top: 1px solid var(--border-light); padding-top: 20px; margin-bottom: 20px;">
              <h3 style="font-size: 18px; font-weight: 800; margin-bottom: 12px;">Trazabilidad en Rutas Turísticas (Resultado CC-01)</h3>
              <div style="display: flex; flex-direction: column; gap: 10px;">${rutasHtml}</div>
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
              <div class="data-pill-box" style="background:#fff;border-color:var(--border-color);">
                <div style="font-weight:800;font-size:14px;margin-bottom:8px;">🎭 Eventos Culturales (EVENTO_CULTURAL)</div>
                ${eventosHtml}
              </div>
              <div class="data-pill-box" style="background:#fff;border-color:var(--border-color);">
                <div style="font-weight:800;font-size:14px;margin-bottom:8px;">🚌 Paradas Inmediatas ≤ 500 m (RE-14)</div>
                ${paradasHtml}
              </div>
              <div class="data-pill-box" style="background:#fff;border-color:var(--border-color);">
                <div style="font-weight:800;font-size:14px;margin-bottom:8px;">📱 Anclajes Realidad Aumentada (PUNTO_ANCLAJE_RA)</div>
                ${anclajesHtml}
              </div>
              <div class="data-pill-box" style="background:#fff;border-color:var(--border-color);">
                <div style="font-weight:800;font-size:14px;margin-bottom:8px;">🏪 Servicios Comerciales en ${this.esc(d.nombre_par)}</div>
                ${serviciosHtml}
              </div>
            </div>
          </div>

          <div>
            <div class="detail-card-panel">
              <div style="display: flex; justify-content: space-between; align-items: baseline; margin-bottom: 14px;">
                <span style="font-size: 20px; font-weight: 800;">${d.es_libre_acceso ? 'Acceso Libre' : 'Pase Digital (CRUD-06)'}</span>
                ${this.badgeEstado(d.estado_op)}
              </div>

              <div style="border: 1px solid var(--border-color); border-radius: 12px; padding: 14px; margin-bottom: 16px;">
                <div style="font-size: 11px; font-weight: 800; color: var(--text-muted); text-transform: uppercase; margin-bottom:6px;">Horarios de Visita (HITO_HORARIOS_VISITA)</div>
                <div style="font-size: 13px; line-height: 1.6;">${horariosHtml}</div>
              </div>

              <button class="btn-primary" style="width: 100%; justify-content: center; padding: 13px; margin-bottom: 10px;" onclick="MockupsLiveDB.openHitoInAR(${d.id_hito})">
                📱 Lanzar Realidad Aumentada 3D de este Hito
              </button>
              <button class="btn-secondary" style="width: 100%; justify-content: center; padding: 11px; margin-bottom: 10px;" onclick="showView('crud-03-rutas')">
                🧭 Explorar Rutas y Secuencias XOR
              </button>
              ${!d.es_libre_acceso ? `<button class="btn-secondary" style="width: 100%; justify-content: center; padding: 11px;" onclick="showView('crud-05-registro')">🎟️ Emitir / Verificar Pase Digital</button>` : ''}
            </div>
          </div>
        </div>
      `;

      const sel = document.getElementById('mockDetailHitoSel');
      if (sel) sel.onchange = () => this.openHitoDetail(sel.value);
    } catch (err) {
      box.innerHTML = `<div class="rbac-live-note">Error cargando Ficha CC-01 (${this.esc(this.role)}): ${this.esc(err.message)}</div>`;
    }
  },

  openRutaFromDetail(idRuta) {
    window.showView('crud-03-rutas');
    setTimeout(() => {
      const sel = document.getElementById('mockRutaSel');
      if (sel) {
        sel.value = String(idRuta);
        this.loadRutaDetail(idRuta);
      }
    }, 80);
  },

  // --------------------------------------------------------------------------
  // VISTA 3: REALIDAD AUMENTADA 3D REAL + CC-03 POSTGRESQL
  // --------------------------------------------------------------------------
  async openHitoInAR(idHito) {
    this.selectedHitoId = Number(idHito);
    try {
      const aRes = await this.request(`/api/modulo-ab/ra/anclajes?id_hito=${idHito}`);
      const anc = (aRes.data || [])[0];
      if (anc) {
        this.arPos = { lat: Number(anc.latitud_anc) - 0.00008, lon: Number(anc.longitud_anc), alt: 1.70 };
      } else {
        const h = this.hitos.find((x) => Number(x.id_hito) === Number(idHito));
        if (h) this.arPos = { lat: Number(h.latitud) - 0.00008, lon: Number(h.longitud), alt: 1.70 };
      }
    } catch { /* fallback a arPos actual */ }
    window.showView('crud-02-ar');
  },

  async loadArView() {
    if (window.ArViewer) {
      window.ArViewer.mount('mockArCanvas', 'mockArVideo');
    }

    const anclajesBody = document.getElementById('mockArAnclajesBody');
    const recBody = document.getElementById('mockRecursos3dBody');
    const presetSel = document.getElementById('mockArPresetSel');

    try {
      const [ancRes, recRes] = await Promise.all([
        this.request('/api/modulo-ab/ra/anclajes'),
        this.request('/api/modulo-ab/ra/recursos')
      ]);
      this.anclajes = ancRes.data || [];
      const recs = recRes.data || [];

      if (presetSel) {
        presetSel.innerHTML = this.anclajes.map((a) =>
          `<option value="${(Number(a.latitud_anc) - 0.00008).toFixed(6)},${Number(a.longitud_anc).toFixed(6)}">#${a.id_hito} ${this.esc(a.nombre_hito)} · Anclaje #${a.num_anclaje} (${this.esc(a.cod_recurso)})</option>`
        ).join('');
      }

      if (anclajesBody) {
        anclajesBody.innerHTML = this.anclajes.map((a) => `
          <tr>
            <td><strong>#${a.id_hito} ${this.esc(a.nombre_hito)}</strong></td>
            <td>#${a.num_anclaje}</td>
            <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(a.cod_recurso)} (${this.esc(a.formato)})</td>
            <td>${a.azimut}° / ${a.inclinacion}°</td>
            <td>${a.radio_act} m</td>
            <td>
              <button class="btn-secondary" style="padding:4px 9px;font-size:11px;" onclick="MockupsLiveDB.focusArAnchor(${a.latitud_anc}, ${a.longitud_anc})">🎯 Enfocar 3D</button>
            </td>
          </tr>`).join('');
      }

      if (recBody) {
        recBody.innerHTML = recs.map((r) => `
          <tr>
            <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(r.cod_recurso)}</td>
            <td style="font-size:12px;"><code>${this.esc(r.url_recurso)}</code></td>
            <td>${this.esc(r.formato)}</td>
            <td>${r.peso_mb} MB</td>
            <td>${Number(r.peso_mb) <= 25 ? '✓ RE-05 Válido (≤25 MB)' : 'Excede'}</td>
            <td><span style="color:var(--green);font-weight:700;">✔ Activo BD</span></td>
          </tr>`).join('');
      }
    } catch (err) {
      if (anclajesBody) anclajesBody.innerHTML = `<tr><td colspan="6"><div class="rbac-live-note">RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div></td></tr>`;
    }

    await this.runCC03Live(true);
  },

  focusArAnchor(lat, lon) {
    this.arPos = { lat: Number(lat) - 0.00008, lon: Number(lon), alt: 1.70 };
    this.runCC03Live(true);
  },

  async runCC03Live(autoLook = false) {
    const hud = document.getElementById('mockArHudTelemetry');
    const titleEl = document.getElementById('mockArCardTitle');
    const fmtEl = document.getElementById('mockArCardFmt');
    const descEl = document.getElementById('mockArCardDesc');
    const paramsBox = document.getElementById('mockArAnchorParams');

    try {
      const res = await this.request(`/api/modulo-ab/ra/proyeccion-cc03?lat_u=${this.arPos.lat}&lon_u=${this.arPos.lon}&alt_u=${this.arPos.alt}`);
      const rows = res.data || [];

      if (window.ArViewer) {
        window.ArViewer.setSceneData(rows, this.arPos);
        if (autoLook && rows.length) {
          const b = Math.round(window.ArViewer.bearingDeg(this.arPos.lat, this.arPos.lon, Number(rows[0].latitud_anc), Number(rows[0].longitud_anc)));
          window.ArViewer.camera.heading = b;
          const hs = document.getElementById('mockArHeading');
          const hv = document.getElementById('mockArHeadingVal');
          if (hs) hs.value = String(b);
          if (hv) hv.textContent = `${b}°`;
        }
      }

      if (rows.length) {
        const a = rows[0];
        if (hud) {
          hud.innerHTML = `Distancia 3D SQL: <strong style="color:#00FF66 !important;">${a.distancia_euclidiana_3d_m} m</strong> (${rows.length} activos)<br>Azimut: <strong>${a.azimut}°</strong> | Pitch: <strong>${a.inclinacion}°</strong> | Radio: <strong style="color:#00E5FF !important;">${a.radio_act} m</strong>`;
        }
        if (titleEl) titleEl.textContent = `${a.hito} (${a.cod_recurso})`;
        if (fmtEl) fmtEl.textContent = `${String(a.formato).toUpperCase()} • ${a.peso_mb} MB`;
        if (descEl) descEl.textContent = `Proyección activa dentro del radio ${a.radio_act} m (fn_calcular_distancia_3d_m PostgreSQL).`;
        if (paramsBox) {
          paramsBox.innerHTML = `
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">HITO ASOCIADO</label><div style="font-weight:700;">#${a.id_hito} ${this.esc(a.hito)}</div></div>
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">DISTANCIA 3D SQL (CC-03)</label><div style="font-weight:800;color:var(--green);">${a.distancia_euclidiana_3d_m} metros</div></div>
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">RADIO EFECTIVO</label><div style="font-weight:700;">${a.radio_act} metros</div></div>
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">AZIMUT / ROTACIÓN</label><div style="font-weight:700;">${a.azimut}° / ${a.rotacion}°</div></div>
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">INCLINACIÓN (PITCH)</label><div style="font-weight:700;">${a.inclinacion}°</div></div>
            <div><label style="font-size:11px;font-weight:700;color:var(--text-muted);">ESCALA VISUAL</label><div style="font-weight:700;">x${a.escala_vis} (${a.altitud_suelo} m suelo)</div></div>`;
        }
      } else {
        if (hud) hud.innerHTML = `Posición: ${this.arPos.lat.toFixed(5)}, ${this.arPos.lon.toFixed(5)}<br><strong>0 modelos RA</strong> dentro del radio de activación.`;
        if (titleEl) titleEl.textContent = 'Sin anclaje RA cercano';
        if (descEl) descEl.textContent = 'Usa el selector superior para teletransportar la cámara a un Hito con anclaje 3D.';
      }
    } catch (err) {
      if (hud) hud.innerHTML = `<span style="color:#FCA5A5;">${this.esc(err.message)}</span>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 4: PLANIFICADOR DE RUTAS 7A & SECUENCIA XOR
  // --------------------------------------------------------------------------
  fillSeqNodoOptions() {
    const tipo = document.getElementById('mockSeqTipo')?.value || 'hito';
    const sel = document.getElementById('mockSeqNodo');
    if (!sel) return;
    sel.innerHTML = tipo === 'hito'
      ? (this.catalogs.hitos || []).map((h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)}</option>`).join('')
      : (this.catalogs.paradas || []).map((p) => `<option value="${this.esc(p.cod_terminal)}">${this.esc(p.cod_terminal)} — ${this.esc(p.nombre_parada)}</option>`).join('');
  },

  async loadRutasView() {
    const sel = document.getElementById('mockRutaSel');
    if (!this.rutas.length) await this.loadCatalogs();
    if (sel && this.rutas.length) {
      const cur = sel.value;
      sel.innerHTML = this.rutas.map((r) => `<option value="${r.id_ruta}">#${r.id_ruta} ${this.esc(r.nombre_ruta)} (${this.esc(r.tipo_ruta)} · ${r.dificultad})</option>`).join('');
      if (cur && this.rutas.some((r) => String(r.id_ruta) === cur)) sel.value = cur;
    }
    this.fillSeqNodoOptions();
    await this.loadRutaDetail(sel?.value || 1);
  },

  async loadRutaDetail(idRuta) {
    const seqList = document.getElementById('mockRutaSeqList');
    const metaCard = document.getElementById('mockRutaMetaCard');
    if (!seqList) return;
    try {
      const [seqRes, cc02Res] = await Promise.all([
        this.request(`/api/modulo-ab/rutas/${idRuta}/secuencia`),
        this.request('/api/modulo-ab/rutas/accesibles-cc02?cod_estado=DC&nombre_mun=Libertador&duracion_max=200').catch(() => ({ data: [] }))
      ]);
      const steps = seqRes.data || [];
      const ruta = this.rutas.find((r) => Number(r.id_ruta) === Number(idRuta)) || {};
      const nextNum = steps.length ? Math.max(...steps.map((s) => Number(s.num_secuencia))) + 1 : 1;
      const numInp = document.getElementById('mockSeqNum');
      if (numInp) numInp.value = nextNum;

      seqList.innerHTML = steps.length
        ? steps.map((s, idx) => `
          <div style="display: flex; gap: 16px; padding: 14px; border: 1px solid var(--border-light); border-radius: 12px; margin-bottom: 10px; background: ${idx === 0 ? 'var(--bg-body)' : '#fff'};">
            <div style="width: 34px; height: 34px; border-radius: 50%; background: ${idx === 0 ? 'var(--primary)' : 'var(--text-main)'}; color: white; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 14px; flex-shrink: 0;">${s.num_secuencia}</div>
            <div style="flex: 1;">
              <div style="display: flex; justify-content: space-between; gap: 8px;">
                <span style="font-weight: 800; font-size: 14px;">${s.id_hito ? `🏛️ Hito: ${this.esc(s.nombre_hito)}` : `🚌 Parada: ${this.esc(s.nombre_parada)} (${this.esc(s.cod_terminal)})`}</span>
                <span style="font-size: 12px; font-weight: 700; color: var(--text-muted);">${s.tiempo_escala} min escala</span>
              </div>
              <div style="font-size: 12px; color: var(--text-muted); margin-top: 3px;">
                Tipo XOR (RE-06): <strong>${s.id_hito ? 'Hito Patrimonial' : 'Parada Intermodal'}</strong> • Desnivel acum.: ${s.desnivel_acum} m • Coords: ${s.latitud}, ${s.longitud}
              </div>
            </div>
          </div>`).join('')
        : '<div class="rbac-live-note">Esta ruta aún no tiene escalas registradas.</div>';

      if (metaCard) {
        const subMeta = ruta.tipo_ruta === 'Fija'
          ? `Salida: <strong>${this.esc(ruta.horario_salida || 'N/D')}</strong> • Guía: <strong>${this.esc(ruta.guia_curador || 'N/D')}</strong> • Cupo: <strong>${ruta.cupo_maximo || '-'}</strong>`
          : `Transporte pref.: <strong>${this.esc(ruta.preferencia_transporte || 'N/D')}</strong> • Ritmo: <strong>${this.esc(ruta.ritmo_caminata || 'N/D')}</strong>`;
        const cc02Rows = (cc02Res.data || []).map((c) => `<li><strong>${this.esc(c.nombre_ruta)}</strong> (${c.duracion_est_min} min · ${c.hitos_incluidos || c.total_escalas || ''} hitos)</li>`).join('');
        metaCard.innerHTML = `
          <h3 style="font-size: 16px; font-weight: 800; margin-bottom: 12px;">Metadatos 7A: #${ruta.id_ruta || idRuta}</h3>
          <div style="font-size: 13px; line-height: 1.7; margin-bottom: 14px;">
            <div><strong>Nombre:</strong> ${this.esc(ruta.nombre_ruta)}</div>
            <div><strong>Tipo Herencia 7A:</strong> <span style="background:var(--blue-light);color:var(--blue);padding:2px 8px;border-radius:6px;font-weight:700;">${this.esc(ruta.tipo_ruta)}</span></div>
            <div>${subMeta}</div>
            <div><strong>Territorio Inicio (RE-07):</strong> ${this.esc(ruta.cod_estado_inicio)} / ${this.esc(ruta.nombre_mun_inicio)}</div>
            <div><strong>Dificultad:</strong> ${this.esc(ruta.dificultad)} • <strong>Duración:</strong> ${ruta.duracion_est_min} min • <strong>Distancia:</strong> ${ruta.distancia_total_km} km</div>
          </div>
          <div style="border-top: 1px solid var(--border-light); padding-top: 14px;">
            <div style="font-size: 11px; font-weight: 800; color: var(--primary); text-transform: uppercase; margin-bottom: 8px;">CC-02: Rutas Accesibles PMR (Libertador)</div>
            <ul style="font-size: 12px; color: var(--text-muted); padding-left: 16px;">${cc02Rows || '<li>Sin rutas PMR en este municipio.</li>'}</ul>
          </div>`;
      }
    } catch (err) {
      seqList.innerHTML = `<div class="rbac-live-note">${this.esc(err.message)}</div>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 5: TRANSPORTE, PARADAS Y VIAS FISICAS
  // --------------------------------------------------------------------------
  async loadTransporteView() {
    const parBody = document.getElementById('mockParadasTbody');
    const viasGrid = document.getElementById('mockViasGrid');
    const extra = document.getElementById('mockVcvYInmediatas');
    try {
      const [pRes, vRes, vcvRes, hpiRes] = await Promise.all([
        this.request('/api/modulo-ab/paradas'),
        this.request('/api/modulo-ab/vias'),
        this.request('/api/modulo-ab/vias/conexiones').catch(() => ({ data: [] })),
        this.request('/api/modulo-ab/hitos/paradas-inmediatas').catch(() => ({ data: [] }))
      ]);
      const paradas = pRes.data || [];
      const vias = vRes.data || [];

      if (parBody) {
        parBody.innerHTML = paradas.map((p) => `
          <tr>
            <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(p.cod_terminal)}</td>
            <td><strong>${this.esc(p.nombre_parada)}</strong><br><small style="color:var(--text-muted);">${p.latitud_parada}, ${p.longitud_parada}</small></td>
            <td>${this.esc(p.modalidad)}</td>
            <td>${p.tarifa_bs ? `Bs. ${p.tarifa_bs}` : 'N/A'}</td>
            <td>${p.accesibilidad ? 'PMR ✓ · Ilum. · Señalización' : 'Sin rampa PMR'}</td>
            <td>${this.esc(p.nombre_via)}</td>
            <td>
              ${this.badgeEstado(p.estado_operativo)}
              <button class="btn-secondary" style="margin-left:6px;padding:3px 8px;font-size:11px;" onclick="MockupsLiveDB.toggleParada('${this.esc(p.cod_terminal)}','${p.estado_operativo === 'Activa' ? 'En mantenimiento' : 'Activa'}')">Alternar</button>
            </td>
          </tr>`).join('');
      }

      if (viasGrid) {
        viasGrid.innerHTML = vias.map((v) => `
          <div style="border: 1px solid var(--border-light); border-radius: 12px; padding: 14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <div style="font-weight: 800; font-size: 14px;">#${v.id_via} ${this.esc(v.nombre_via)}</div>
              ${this.badgeEstado(v.tipo_condicion)}
            </div>
            <div style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Tipo: ${this.esc(v.tipo_infraestructura)} • Vel. Máx: ${v.velocidad_max_kmh} km/h</div>
            <div style="font-size: 11px; color: var(--green); font-weight: 700; margin-top: 6px;">Modos (RE-15): ${this.esc(v.modos_permitidos || 'Ninguno')}</div>
          </div>`).join('');
      }

      if (extra) {
        const vcv = vcvRes.data || [];
        const hpi = hpiRes.data || [];
        extra.innerHTML = `
          <div style="background:white;border:1px solid var(--border-color);border-radius:16px;padding:20px;">
            <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">Grafo de Conexiones Viales (VIA_CONECTA_VIA · RE-09)</h3>
            <table class="clean-table"><thead><tr><th>Origen</th><th>→</th><th>Destino</th></tr></thead><tbody>
              ${vcv.map((c) => `<tr><td>#${c.id_via_origen} ${this.esc(c.via_origen)}</td><td>→</td><td>#${c.id_via_destino} ${this.esc(c.via_destino)}</td></tr>`).join('') || '<tr><td colspan="3">Sin conexiones visibles</td></tr>'}
            </tbody></table>
          </div>
          <div style="background:white;border:1px solid var(--border-color);border-radius:16px;padding:20px;">
            <h3 style="font-size:15px;font-weight:800;margin-bottom:10px;">Paradas Inmediatas ≤ 500 m (HITO_PARADA_INMEDIATA · RE-14)</h3>
            <table class="clean-table"><thead><tr><th>Hito</th><th>Parada</th><th>Distancia</th></tr></thead><tbody>
              ${hpi.map((x) => `<tr><td>${this.esc(x.nombre_hito)}</td><td><code>${this.esc(x.cod_terminal)}</code> ${this.esc(x.nombre_parada)}</td><td><strong>${x.distancia_metros} m</strong></td></tr>`).join('') || '<tr><td colspan="3">Sin registros</td></tr>'}
            </tbody></table>
          </div>`;
      }
    } catch (err) {
      if (parBody) parBody.innerHTML = `<tr><td colspan="7"><div class="rbac-live-note">RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div></td></tr>`;
    }
  },

  async toggleParada(cod, nuevo) {
    try {
      await this.request(`/api/modulo-ab/paradas/${encodeURIComponent(cod)}/estado`, {
        method: 'PATCH',
        body: JSON.stringify({ estado_operativo: nuevo })
      });
      await this.loadTransporteView();
    } catch (err) { alert(err.message); }
  },

  // --------------------------------------------------------------------------
  // VISTA 6: REPORTES ESTRATEGICOS REP-01 A REP-04
  // --------------------------------------------------------------------------
  async loadReportesTab() {
    const kpiCard = (lbl, val, color = '#1e293b') =>
      `<div style="background:white;border:1px solid var(--border-color);border-radius:14px;padding:18px;"><div style="font-size:11px;font-weight:800;color:var(--text-muted);text-transform:uppercase;">${lbl}</div><div style="font-size:24px;font-weight:800;color:${color};margin-top:4px;">${val}</div></div>`;

    // REP-01
    try {
      const r1 = await this.request('/api/modulo-ab/reportes/rep01');
      const rows = r1.data || [];
      document.getElementById('mockRep01Badge').textContent = `${rows.length} Paradas Analizadas`;
      document.getElementById('mockRep01Kpis').innerHTML =
        kpiCard('Total Registros', rows.length) +
        kpiCard('Paradas Activas', rows.filter((x) => x.estado_operativo === 'Activa').length, 'var(--green)') +
        kpiCard('Con Mantenimiento/Alerta', rows.filter((x) => x.estado_operativo !== 'Activa' || x.condicion_via !== 'Optima').length, 'var(--warning)') +
        kpiCard('Con Acceso PMR', rows.filter((x) => x.pmr_certificada).length, '#0284c7');
      document.getElementById('mockRep01Body').innerHTML = rows.map((x) => `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(x.cod_terminal)}</td>
          <td>${this.esc(x.nombre_via)} (${this.esc(x.condicion_via)})</td>
          <td><strong>${this.esc(x.nombre_parada)}</strong></td>
          <td>${this.esc(x.modalidad)} (Bs. ${x.tarifa_bs})</td>
          <td>${this.badgeEstado(x.estado_operativo)}</td>
          <td>${x.hitos_cercanos_500m || 0} hitos · ${x.rutas_que_transbordan || 0} rutas</td>
          <td>${x.pmr_certificada ? 'PMR ✓' : 'Sin PMR'}</td>
        </tr>`).join('');
    } catch (e) {
      document.getElementById('mockRep01Body').innerHTML = `<tr><td colspan="7"><div class="rbac-live-note">REP-01 RBAC (${this.esc(this.role)}): ${this.esc(e.message)}</div></td></tr>`;
    }

    // REP-02
    try {
      const r2 = await this.request('/api/modulo-c/reportes/rep02/detalle');
      const rows = r2.data || [];
      document.getElementById('mockRep02Badge').textContent = `${rows.length} Credenciales Auditadas`;
      document.getElementById('mockRep02Body').innerHTML = rows.map((c) => `
        <tr>
          <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(c.codigo_verificacion)}</td>
          <td>${this.esc(c.reserva || '-')}</td>
          <td>${this.esc(c.visitante_titular || '-')}</td>
          <td>${String(c.fecha_hora_visita || '').slice(0, 16)}</td>
          <td>${c.nro_beneficiarios} personas</td>
          <td>Bs. ${c.monto_abonado}</td>
          <td>${this.badgeEstado(c.estado_credencial)}</td>
        </tr>`).join('');
    } catch (e) {
      document.getElementById('mockRep02Body').innerHTML = `<tr><td colspan="7"><div class="rbac-live-note">REP-02 RBAC (${this.esc(this.role)}): ${this.esc(e.message)}</div></td></tr>`;
    }

    // REP-03
    try {
      const r3 = await this.request('/api/modulo-d/reportes/rep03');
      const rows = r3.data || [];
      const avgDesc = rows.length ? (rows.reduce((s, x) => s + Number(x.porcentaje_descuento || 0), 0) / rows.length).toFixed(1) : '0.0';
      const totalIng = rows.reduce((s, x) => s + Number(x.precio_consolidado_bs || 0) * Number(x.cupo_maximo || 0), 0).toFixed(2);
      document.getElementById('mockRep03Badge').textContent = `${rows.length} Experiencias en BD`;
      document.getElementById('mockRep03Kpis').innerHTML =
        kpiCard('Experiencias Totales', `${rows.length} Combos`) +
        kpiCard('Descuento Promedio', `${avgDesc}%`, '#0284c7') +
        kpiCard('Vigentes Hoy', rows.filter((x) => x.estatus_vigencia === 'Vigente').length, '#16a34a') +
        kpiCard('Potencial Consolidado', `Bs. ${totalIng}`, '#16a34a');
      document.getElementById('mockRep03Body').innerHTML = rows.map((x) => `
        <tr>
          <td><strong>${this.esc(x.codigo_promocional)}</strong><br><small>${this.esc(x.titulo_exp)}</small></td>
          <td>${this.esc(x.comercio_promotor || '-')}</td>
          <td>${this.esc(x.nombre_ruta || '-')}</td>
          <td>Bs. ${x.precio_consolidado_bs}</td>
          <td>${x.porcentaje_descuento}% OFF</td>
          <td>${x.cupo_maximo} cupos</td>
          <td>${String(x.fecha_vencimiento).slice(0, 10)}</td>
          <td>${this.badgeEstado(x.estatus_vigencia)}</td>
        </tr>`).join('');
    } catch (e) {
      document.getElementById('mockRep03Body').innerHTML = `<tr><td colspan="8"><div class="rbac-live-note">REP-03 RBAC (${this.esc(this.role)}): ${this.esc(e.message)}</div></td></tr>`;
    }

    // REP-04
    try {
      const r4 = await this.request('/api/modulo-d/reportes/rep04');
      const rows = r4.data || [];
      const crit = rows.filter((x) => x.nivel_severidad === 'Critica' || x.nivel_severidad === 'Alta').length;
      document.getElementById('mockRep04Badge').textContent = `${rows.length} Incidencias Monitoreadas (${crit} Altas/Críticas)`;
      document.getElementById('mockRep04Kpis').innerHTML =
        kpiCard('Reportes Totales', rows.length) +
        kpiCard('Altas / Críticas', crit, '#dc2626') +
        kpiCard('Total Prórrogas', rows.reduce((s, x) => s + Number(x.cantidad_prorrogas || 0), 0), '#ea580c') +
        kpiCard('Cerradas', rows.filter((x) => x.estado_incidencia === 'Cerrada').length, '#16a34a');
      document.getElementById('mockRep04Body').innerHTML = rows.map((x) => `
        <tr>
          <td><strong>${this.esc(x.num_reporte)}</strong></td>
          <td>${this.esc(x.elemento_afectado)}</td>
          <td>${this.esc(x.tipo_elemento)} • Reporta: ${this.esc(x.rol_reportante)}</td>
          <td>${String(x.fecha_deteccion).slice(0, 10)}</td>
          <td>${String(x.fecha_est_resolucion).slice(0, 10)}</td>
          <td>${x.cantidad_prorrogas ?? '0'}${x.ultima_fecha_prorrogada ? ` (hasta ${String(x.ultima_fecha_prorrogada).slice(0, 10)})` : ''}</td>
          <td><strong>${this.esc(x.nivel_severidad)}</strong></td>
          <td>${this.badgeEstado(x.estado_incidencia)}</td>
        </tr>`).join('');
    } catch (e) {
      document.getElementById('mockRep04Body').innerHTML = `<tr><td colspan="8"><div class="rbac-live-note">REP-04 RBAC (${this.esc(this.role)}): ${this.esc(e.message)}</div></td></tr>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 7: MODULO C — DIRECTORIO DE ACTORES
  // --------------------------------------------------------------------------
  async loadActoresView() {
    const grid = document.getElementById('mockActoresGrid');
    const countLbl = document.getElementById('mockActCount');
    const auditBox = document.getElementById('mockActAuditBox');
    if (!grid) return;

    const tabs = { guias: 'mockActTabGuias', comercios: 'mockActTabComercios', todos: 'mockActTabTodos' };
    Object.entries(tabs).forEach(([k, id]) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      if (k === this.actoresTab) {
        btn.style.background = '#222';
        btn.style.color = '#fff';
        btn.style.border = 'none';
      } else {
        btn.style.background = 'none';
        btn.style.color = 'var(--text-muted)';
        btn.style.border = '1px solid var(--border-color)';
      }
    });

    const q = document.getElementById('mockActSearchQ')?.value || '';
    const idioma = document.getElementById('mockActFilterIdioma')?.value || '';
    const tarifa_max = document.getElementById('mockActFilterTarifa')?.value || '';

    try {
      if (this.actoresTab === 'guias') {
        const res = await this.request(`/api/modulo-c/guias/directorio?${new URLSearchParams({ q, idioma, tarifa_max, limit: 20 })}`);
        const rows = res.data || [];
        if (countLbl) countLbl.innerHTML = `Visualizando <strong>${rows.length} Guías Acreditados</strong> (Ranking SQL CC-05)`;
        grid.innerHTML = rows.map((g) => `
          <div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:20px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <div style="font-weight:800;font-size:15px;">🧭 ${this.esc(g.nombre_completo)} <span style="color:var(--green);">✓</span></div>
              <span style="background:#EEF2FF;color:#3730A3;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:800;">Rank #${g.ranking_guia}</span>
            </div>
            <div style="background:#F0FFF4;border-radius:6px;padding:5px 10px;font-size:11px;font-weight:700;color:#008A05;margin-bottom:8px;">Acreditación: ${this.esc(g.acreditacion_oficial)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">📍 ${this.esc(g.zona_asignada)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">⏱ ${g.anos_trayectoria} años • Idiomas: ${this.esc(g.idiomas || 'ES')}</div>
            <div style="font-size:13px;">Honorario: <strong style="color:var(--primary);">Bs. ${g.tarifa_horaria}/hora</strong></div>
          </div>`).join('') || '<div class="rbac-live-note" style="grid-column:1/-1;">Sin guías encontrados.</div>';
      } else if (this.actoresTab === 'comercios') {
        const res = await this.request(`/api/modulo-c/comercios/directorio?${new URLSearchParams({ q, limit: 20 })}`);
        const rows = res.data || [];
        if (countLbl) countLbl.innerHTML = `Visualizando <strong>${rows.length} Comercios Aliados Activos</strong>`;
        grid.innerHTML = rows.map((c) => `
          <div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:20px;">
            <div style="font-weight:800;font-size:15px;margin-bottom:6px;">🏪 ${this.esc(c.razon_social)}</div>
            <div style="font-size:11px;font-weight:700;background:#F2F2F2;padding:4px 8px;border-radius:6px;display:inline-block;margin-bottom:8px;">RIF: ${this.esc(c.rif_comercio)} • ${this.esc(c.categoria_comercial)}</div>
            <div style="font-size:12px;color:var(--text-muted);margin-bottom:4px;">📍 ${this.esc(c.ubicacion)}</div>
            <div style="font-size:12px;color:var(--text-muted);">👥 Aforo: ${c.aforo_max} • Horario: ${this.esc(c.horario_atencion)} • <strong>${c.servicios} servicios</strong></div>
          </div>`).join('');
      } else {
        const res = await this.request(`/api/modulo-c/usuarios?${new URLSearchParams({ q, limit: 20 })}`);
        const rows = res.data || [];
        if (countLbl) countLbl.innerHTML = `Visualizando <strong>${rows.length} Usuarios 7A</strong> (Sujeto a RBAC de USUARIO)`;
        grid.innerHTML = rows.map((u) => `
          <div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:18px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <strong>#${u.id_usuario} ${this.esc(u.nombre)}</strong>
              <span style="background:#E0E7FF;color:#3730A3;padding:2px 8px;border-radius:6px;font-size:11px;font-weight:800;">${this.esc(u.tipo_usuario)}</span>
            </div>
            <div style="font-size:12px;color:var(--text-muted);">ID Fiscal/Doc: <code>${this.esc(u.identificador)}</code></div>
            <div style="font-size:12px;color:var(--text-muted);">Email: ${this.esc(u.email)} • Estado: <strong>${this.esc(u.estado_cuenta)}</strong></div>
          </div>`).join('');
      }

      if (auditBox) {
        auditBox.innerHTML = `
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:10px;">CONEXIÓN DIRECTA 7A</div>
          <div style="font-size:18px;font-weight:800;color:var(--text-main);">Rol: ${this.esc(this.role)}</div>
          <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">Superclase USUARIO con herencia Opción 7A (Visitante, Guía, Comercio, Institución).</div>`;
      }
    } catch (err) {
      grid.innerHTML = `<div class="rbac-live-note" style="grid-column:1/-1;">RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 8: REGISTRO Y PASES DIGITALES (CREDENCIAL_ACCESO + CC-06)
  // --------------------------------------------------------------------------
  async loadRegistroYCreds() {
    const wrap = document.getElementById('mockCredsTableWrap');
    if (!wrap) return;
    try {
      const res = await this.request('/api/modulo-c/credenciales?limit=15');
      const rows = res.data || [];
      wrap.innerHTML = `
        <table class="clean-table">
          <thead><tr><th>Código</th><th>Tipo</th><th>Destino / Servicio</th><th>Beneficiarios</th><th>Monto (Bs.)</th><th>Estado</th></tr></thead>
          <tbody>
            ${rows.map((c) => `
              <tr>
                <td style="font-family:var(--font-mono);font-weight:700;">${this.esc(c.codigo_verificacion)}</td>
                <td>${this.esc(c.tipo_reserva)}</td>
                <td>${this.esc(c.reserva)}</td>
                <td>${c.nro_beneficiarios}</td>
                <td>Bs. ${c.monto_abonado}</td>
                <td>${this.badgeEstado(c.estado_credencial)}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) {
      wrap.innerHTML = `<div class="rbac-live-note">RBAC/Sesión (${this.esc(this.role)}): ${this.esc(err.message)} (Inicia sesión en AUTH o usa rol_admin_bd / rol_institucion).</div>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 9: REP-05 RENDIMIENTO COMERCIAL
  // --------------------------------------------------------------------------
  async loadRep05() {
    const kpis = document.getElementById('mockRep05Kpis');
    const body = document.getElementById('mockRep05Body');
    const foot = document.getElementById('mockRep05Foot');
    const sub = document.getElementById('mockRep05Sub');
    if (!body) return;

    try {
      const [r5Res, r2Res] = await Promise.all([
        this.request('/api/modulo-c/reportes/rep05'),
        this.request('/api/modulo-c/reportes/rep02').catch(() => ({ data: [] }))
      ]);
      const rows = r5Res.data || [];
      const rep2Total = (r2Res.data || []).find((x) => x.tipo_reserva === 'TOTAL') || {};
      if (sub) sub.textContent = `Mostrando ${rows.length} comercios aliados en vw_rep05_monitoreo_comercios_y_servicios`;

      const totalServ = rows.reduce((s, r) => s + Number(r.total_servicios_ofertados || 0), 0);
      const totalExp = rows.reduce((s, r) => s + Number(r.experiencias_promocionales_activas || 0), 0);
      const totalCanjes = Number(rep2Total.canjeadas || 0);
      const totalIng = Number(rep2Total.monto_facturado_bs || 0);
      const avgTarifa = rows.length ? (rows.reduce((s, r) => s + Number(r.tarifa_promedio_bs || 0), 0) / rows.length).toFixed(2) : '0.00';

      const k = (t, v, d, c = 'var(--text-main)') => `<div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:20px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);margin-bottom:6px;">${t}</div><div style="font-size:28px;font-weight:800;color:${c};">${v}</div><div style="font-size:12px;color:var(--text-muted);margin-top:4px;">${d}</div></div>`;
      if (kpis) {
        kpis.innerHTML =
          k('COMERCIOS ALIADOS', rows.length, `${totalServ} servicios publicados`) +
          k('PASES CANJEADOS (REP-02)', totalCanjes, `De ${rep2Total.total_emitidas || 0} credenciales emitidas`, 'var(--green)') +
          k('FACTURACIÓN PASES (REP-02)', `Bs. ${totalIng.toFixed(2)}`, 'Datos consolidados PostgreSQL', 'var(--primary)') +
          k('TARIFA MEDIA SERVICIOS', `Bs. ${avgTarifa}`, `${totalExp} experiencias vigentes`);
      }

      body.innerHTML = rows.map((r) => `
        <tr>
          <td><strong>${this.esc(r.razon_social)}</strong><br><span style="font-size:11px;color:var(--text-muted);">${this.esc(r.rif_comercio)} · Permiso ${this.esc(r.num_permiso_sanitario)}</span></td>
          <td>${this.esc(r.categoria_comercial)} (${r.total_servicios_ofertados} serv.)</td>
          <td>Bs. ${r.tarifa_promedio_bs || '0.00'}</td>
          <td>${this.esc(r.tipologias_ofertadas || '-')}</td>
          <td>${r.experiencias_promocionales_activas || 0} vigentes</td>
          <td>Aforo: ${r.aforo_max} personas</td>
          <td>${this.esc(r.horario_atencion)}</td>
        </tr>`).join('');

      if (foot) {
        foot.innerHTML = `<tr style="background:#FAFAFA;font-weight:700;"><td colspan="6"><strong>FACTURACIÓN TOTAL POR CREDENCIALES DIGITALES (vw_rep02_redencion_credenciales)</strong></td><td style="font-size:15px;"><strong>Bs. ${totalIng.toFixed(2)}</strong></td></tr>`;
      }
    } catch (err) {
      body.innerHTML = `<tr><td colspan="7"><div class="rbac-live-note">REP-05 RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div></td></tr>`;
    }
  },

  // --------------------------------------------------------------------------
  // VISTA 11: MODULO D — INCIDENCIAS, PRORROGAS, EXPERIENCIAS Y EVALUACIONES
  // --------------------------------------------------------------------------
  async loadModuloD() {
    const kpiWrap = document.getElementById('mockDKpis');
    const incBody = document.getElementById('mockDIncBody');
    const expGrid = document.getElementById('mockDExpGrid');
    const evalGrid = document.getElementById('mockDEvalGrid');
    const hitoSel = document.getElementById('mockNewIncHito');

    if (hitoSel && !hitoSel.options.length && (this.catalogs.hitos || []).length) {
      hitoSel.innerHTML = this.catalogs.hitos.map((h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)}</option>`).join('');
    }

    const q = document.getElementById('mockDIncSearch')?.value || '';
    let incRows = [];
    let expRows = [];
    let evalRows = [];

    if (incBody) {
      try {
        const res = await this.request(`/api/modulo-d/incidencias?${new URLSearchParams({ q, limit: 25 })}`);
        incRows = res.data || [];
        incBody.innerHTML = incRows.map((i) => `
          <tr>
            <td><strong>${this.esc(i.num_reporte)}</strong></td>
            <td>${String(i.fecha_deteccion).slice(0, 10)}</td>
            <td><strong>${this.esc(i.tipo_afectado)}:</strong> ${this.esc(i.elemento_afectado)}</td>
            <td><strong>${this.esc(i.nivel_severidad)}</strong></td>
            <td>${this.esc(i.narrativa)}</td>
            <td>${String(i.fecha_est_resolucion).slice(0, 10)}</td>
            <td>${this.badgeEstado(i.estado_incidencia)}</td>
            <td>${i.total_prorrogas === null ? 'Restringido RBAC' : `${i.total_prorrogas} prórrogas`}</td>
            <td>
              <button onclick="openModalProrrogaDetalle('${this.esc(i.num_reporte)}')" style="border:1px solid var(--border-color);background:#fff;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;">+ Prórroga</button>
            </td>
          </tr>`).join('');
      } catch (err) {
        incBody.innerHTML = `<tr><td colspan="9"><div class="rbac-live-note">INCIDENCIAS RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div></td></tr>`;
      }
    }

    if (expGrid) {
      try {
        const res = await this.request('/api/modulo-d/experiencias');
        expRows = res.data || [];
        expGrid.innerHTML = expRows.map((x) => `
          <div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:20px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px;">
              <span style="background:#FCE8E8;color:#C62828;padding:3px 8px;border-radius:6px;font-size:11px;font-weight:800;font-family:var(--font-mono);">${this.esc(x.codigo_promocional)}</span>
              <span style="background:#C6F6D5;color:#22543D;padding:3px 8px;border-radius:20px;font-size:11px;font-weight:700;">Act: ${String(x.fecha_activacion).slice(0, 10)}</span>
            </div>
            <h4 style="font-size:15px;font-weight:800;margin-bottom:6px;">${this.esc(x.titulo_exp)}</h4>
            <p style="font-size:12px;color:var(--text-muted);margin-bottom:10px;">${this.esc(x.descripcion)} (${this.esc(x.razon_social)})</p>
            <div style="display:flex;justify-content:space-between;padding-top:10px;border-top:1px solid var(--border-light);font-size:12px;">
              <div>Cupo máx: <strong>${x.cupo_maximo}</strong></div>
              <div>Desc: <strong style="color:var(--green);">${x.porcentaje_descuento}%</strong></div>
              <div><strong>Bs. ${x.precio_consolidado_bs}</strong></div>
            </div>
          </div>`).join('');
      } catch (err) {
        expGrid.innerHTML = `<div class="rbac-live-note" style="grid-column:1/-1;">EXPERIENCIAS RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div>`;
      }
    }

    if (evalGrid) {
      try {
        const res = await this.request('/api/modulo-d/evaluaciones');
        evalRows = res.data || [];
        evalGrid.innerHTML = evalRows.map((ev) => `
          <div style="border:1px solid var(--border-light);border-radius:10px;padding:16px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <strong>${this.esc(ev.visitante)} → ${this.esc(ev.destino)}</strong>
              <span style="background:${ev.marca_verificada ? '#C6F6D5' : '#FEF3C7'};color:${ev.marca_verificada ? '#22543D' : '#92400E'};padding:2px 8px;border-radius:12px;font-size:10px;font-weight:800;">
                ${ev.marca_verificada ? 'VISITA VERIFICADA ✓' : 'SIN VERIFICACIÓN'}
              </span>
            </div>
            <div style="font-size:13px;color:#D97706;margin-bottom:6px;">★ ${ev.calificacion}/5 · Seguridad Percibida: ${ev.seguridad_percibida}/5</div>
            <p style="font-size:12px;color:var(--text-muted);">${this.esc(ev.opinion || 'Sin comentarios')}</p>
          </div>`).join('');
      } catch (err) {
        evalGrid.innerHTML = `<div class="rbac-live-note" style="grid-column:1/-1;">EVALUACIONES RBAC (${this.esc(this.role)}): ${this.esc(err.message)}</div>`;
      }
    }

    if (kpiWrap) {
      const k = (lbl, val, sub, color = 'var(--text-main)') => `<div style="background:#fff;border:1px solid var(--border-color);border-radius:var(--radius-md);padding:18px;"><div style="font-size:11px;font-weight:700;text-transform:uppercase;color:var(--text-muted);">${lbl}</div><div style="font-size:28px;font-weight:800;color:${color};margin-top:4px;">${val}</div><div style="font-size:11px;color:var(--text-muted);margin-top:4px;">${sub}</div></div>`;
      kpiWrap.innerHTML =
        k('INCIDENCIAS EN BD', incRows.length, 'Sincronizado en vivo') +
        k('ALTAS / CRÍTICAS', incRows.filter((i) => i.nivel_severidad === 'Critica' || i.nivel_severidad === 'Alta').length, 'Alertas prioritarias', '#E53E3E') +
        k('EXPERIENCIAS 7A', expRows.length, 'PK compuesta (Título + Fecha)', '#DD6B20') +
        k('EVALUACIONES', evalRows.length, 'Con marca de visita verificada', '#16a34a');
    }

    const b1 = document.getElementById('d-subtab-btn-1');
    const b2 = document.getElementById('d-subtab-btn-2');
    const b3 = document.getElementById('d-subtab-btn-3');
    if (b1) b1.textContent = `🚨 Incidencias & Prórrogas (${incRows.length})`;
    if (b2) b2.textContent = `🎟️ Experiencias Promocionales (${expRows.length})`;
    if (b3) b3.textContent = `⭐ Evaluaciones & Seguridad (${evalRows.length})`;
  }
};

window.addEventListener('DOMContentLoaded', () => {
  window.MockupsLiveDB.init();
});
