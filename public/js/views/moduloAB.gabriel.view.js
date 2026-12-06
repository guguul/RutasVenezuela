/**
 * CAPA VISTA FRONTEND (MVC) — Módulos A y B
 * Responsable / Autor: Gabriel (INFO-02012 — UCAB)
 * Cubre el 100% de las 19 tablas de los Módulos A y B:
 *   - Mapa Real de Venezuela (Leaflet + GeoJSON + OSM) + Ficha Detallada CC-01
 *   - CRUD-01 Hitos, Horarios, Categorías, Eventos Culturales y Catálogo Territorial
 *   - CRUD-02 Visor de Realidad Aumentada 3D Real (WebRTC + 3D + CC-03), Anclajes y Recursos 3D
 *   - CRUD-03 Rutas 7A (Fija / Dinámica), Secuencia XOR y Motor CC-02
 *   - CRUD-04 Red Vial, Conexiones Viales, Modos Permitidos, Paradas e Inmediatas (CC-04)
 */
window.ModuloABView = {
  state: { page: 1, limit: 6, sortBy: 'id_hito', sortDir: 'ASC', q: '', cod_estado: '', estado_op: '' },
  rutaState: { page: 1, limit: 6, sortBy: 'id_ruta', sortDir: 'ASC', q: '', dificultad: '', tipo_ruta: '' },
  subtab: 'hitos',
  catalogs: { estados: [], municipios: [], parroquias: [], categorias: [], recursos: [], paradas: [], hitos: [], vias: [] },
  selectedHitoId: 1,
  arPos: { lat: 10.511300, lon: -66.912200, alt: 1.70 },

  esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  field(label, control, hint = '') {
    return `<div class="field"><label>${label}</label>${control}${hint ? `<small class="hint">${hint}</small>` : ''}</div>`;
  },

  estadoBadge(est) {
    const cls = (est === 'Operativo' || est === 'Activa' || est === 'Optima')
      ? 'ok'
      : (est === 'Restauracion' || est === 'En mantenimiento' || est === 'Regular')
        ? 'warn'
        : 'err';
    return `<span class="badge-op ${cls}">${this.esc(est)}</span>`;
  },

  async loadCatalogs() {
    try {
      const res = await ApiClient.request('/api/modulo-ab/catalogos');
      this.catalogs = res.data || this.catalogs;
    } catch {
      // Mantiene catálogos vacíos si rol_anonimo bloquea la consulta
    }
  },

  bindCascade(estadoSelId, munSelId, parSelId) {
    const estEl = document.getElementById(estadoSelId);
    const munEl = document.getElementById(munSelId);
    const parEl = parSelId ? document.getElementById(parSelId) : null;
    if (!estEl || !munEl) return;

    const fillPar = () => {
      if (!parEl) return;
      const list = (this.catalogs.parroquias || []).filter(
        (p) => p.cod_estado === estEl.value && p.nombre_mun === munEl.value
      );
      parEl.innerHTML = list.length
        ? list.map((p) => `<option value="${this.esc(p.nombre_par)}">${this.esc(p.nombre_par)}</option>`).join('')
        : '<option value="">(sin parroquias visibles)</option>';
    };

    const fillMun = () => {
      const list = (this.catalogs.municipios || []).filter((m) => m.cod_estado === estEl.value);
      munEl.innerHTML = list.length
        ? list.map((m) => `<option value="${this.esc(m.nombre_mun)}">${this.esc(m.nombre_mun)}</option>`).join('')
        : '<option value="">(sin municipios visibles)</option>';
      fillPar();
    };

    estEl.onchange = fillMun;
    munEl.onchange = fillPar;
    fillMun();
  },

  async mount(container) {
    if (window.ArViewer) window.ArViewer.stop();
    await this.loadCatalogs();

    container.innerHTML = `
      <div class="toolbar" style="margin-bottom:14px;">
        <button class="btn-outline" data-ab-sub="hitos">CRUD-01: Mapa de Venezuela, Hitos y CC-01</button>
        <button class="btn-outline" data-ab-sub="ra">CRUD-02: Visor RA 3D Real (CC-03) y Anclajes</button>
        <button class="btn-outline" data-ab-sub="rutas">CRUD-03: Rutas 7A, Secuencia XOR y CC-02</button>
        <button class="btn-outline" data-ab-sub="vias">CRUD-04: Red Vial, Modos, Paradas CC-04 e Inmediatas</button>
      </div>
      <div id="abWorkspace"></div>
    `;

    const switchSub = (key) => {
      if (key !== 'ra' && window.ArViewer) window.ArViewer.stop();
      this.subtab = key;
      container.querySelectorAll('[data-ab-sub]').forEach((b) => {
        b.className = b.dataset.abSub === key ? 'btn-primary' : 'btn-outline';
      });
      const map = {
        hitos: () => this.renderHitos(),
        ra: () => this.renderRA(),
        rutas: () => this.renderRutas(),
        vias: () => this.renderVias()
      };
      map[key]();
    };

    container.querySelectorAll('[data-ab-sub]').forEach((btn) => {
      btn.onclick = () => switchSub(btn.dataset.abSub);
    });

    switchSub(this.subtab);
  },

  // ============================================================================
  // SUB-PESTAÑA 1: MAPA REAL DE VENEZUELA, CRUD-01 HITOS, FICHA CC-01, EVENTOS Y HORARIOS
  // ============================================================================
  async renderHitos() {
    const ws = document.getElementById('abWorkspace');
    const estadosOpts = (this.catalogs.estados || []).map(
      (e) => `<option value="${this.esc(e.cod_estado)}">${this.esc(e.cod_estado)} — ${this.esc(e.nombre)}</option>`
    ).join('');
    const catOpts = (this.catalogs.categorias || []).map(
      (c) => `<option value="${this.esc(c.cod_cat)}">${this.esc(c.cod_cat)} — ${this.esc(c.nombre_cat)}</option>`
    ).join('');
    const hitosOpts = (this.catalogs.hitos || []).map(
      (h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)} (${this.esc(h.estado_op)})</option>`
    ).join('');

    ws.innerHTML = `
      <div class="card">
        <h2>Mapa Geográfico Interactivo de Venezuela (Datos Reales PostgreSQL) y Ficha Detallada CC-01</h2>
        <div class="toolbar">
          <div style="display:flex;flex-wrap:wrap;gap:6px;">
            ${(window.VENEZUELA_REGIONS || []).map((r) =>
              `<button type="button" class="btn-outline" data-region="${r.key}" style="padding:5px 10px;font-size:0.78rem;">${r.label}</button>`
            ).join('')}
          </div>
          ${this.field('Trazar Ruta en Mapa', '<select id="abMapRutaSelect"><option value="">(Ninguna ruta trazada)</option></select>')}
          <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;font-weight:600;margin-bottom:6px;">
            <input id="abMapShowParadas" type="checkbox" style="width:auto;" checked /> Mostrar Paradas de Transporte
          </label>
        </div>

        <div class="two-col-map">
          <div>
            <div id="abVenezuelaMap"></div>
            <p style="font-size:0.78rem;color:var(--muted);margin:6px 0 0;">
              Haz clic en cualquier hito sobre el mapa de Venezuela para consultar en vivo su Ficha Integral CC-01 desde PostgreSQL.
              <span class="badge-op ok">Verde: Operativo</span>
              <span class="badge-op warn">Ámbar: Restauración</span>
              <span class="badge-op err">Rojo: Clausurado</span>
            </p>
          </div>
          <div id="abFichaCC01Panel" class="ficha-card">
            <p style="color:var(--muted);">Cargando ficha del hito...</p>
          </div>
        </div>
      </div>

      <div class="card">
        <h2>CRUD-01 (Gabriel): Explorador de Hitos Patrimoniales</h2>
        <div class="toolbar">
          ${this.field('Buscar por nombre o descripción', `<input id="abSearchQ" type="text" placeholder="Ej. Panteón, Coro, Mukumbarí..." value="${this.esc(this.state.q)}" />`)}
          ${this.field('Filtrar por Estado', `<select id="abFilterEstado"><option value="">Todos los Estados</option>${estadosOpts}</select>`)}
          ${this.field('Filtrar por Estatus Operativo', `
            <select id="abFilterOp">
              <option value="">Todos los Estatus</option>
              <option value="Operativo">Operativo</option>
              <option value="Restauracion">Restauracion</option>
              <option value="Clausurado">Clausurado</option>
              <option value="Cerrado permanente">Cerrado permanente</option>
            </select>`)}
          <div class="field-actions"><button id="abBtnBuscar" class="btn-primary">Buscar</button></div>
        </div>
        <div id="abHitosTable"></div>
      </div>

      <div class="card">
        <h2>Registrar Nuevo Hito y Horario Inicial vía SP (sp_registrar_hito_con_horario)</h2>
        <form id="abFormHito" class="grid-form">
          ${this.field('Nombre del Hito (RE-01 único/parroquia)', '<input name="nombre" placeholder="Ej. Basílica de Santa Teresa" required />')}
          ${this.field('Reseña Histórica / Descripción', '<input name="descripcion" placeholder="Valor patrimonial y contexto" />')}
          ${this.field('Latitud Decimal (VE: 0.60 .. 12.50)', '<input name="latitud" type="number" step="0.000001" value="10.503000" required />')}
          ${this.field('Longitud Decimal (VE: -73.40 .. -59.80)', '<input name="longitud" type="number" step="0.000001" value="-66.911000" required />')}
          ${this.field('Elevación sobre el Mar (m)', '<input name="elevacion" type="number" step="0.01" value="905.00" required />')}
          ${this.field('Acceso Público', '<select name="es_libre_acceso"><option value="true">Libre acceso (TRUE)</option><option value="false">Requiere Pase/Credencial (FALSE)</option></select>')}
          ${this.field('Estado (Territorio)', `<select id="abHitoEst" name="cod_estado" required>${estadosOpts}</select>`)}
          ${this.field('Municipio (Dependiente de Estado)', '<select id="abHitoMun" name="nombre_mun" required></select>')}
          ${this.field('Parroquia (Dependiente de Municipio)', '<select id="abHitoPar" name="nombre_par" required></select>')}
          ${this.field('Categoría Inicial', `<select name="cod_cat" required>${catOpts}</select>`)}
          ${this.field('Día de Visita Inicial', `
            <select name="dia_semana">
              <option value="Martes">Martes</option><option value="Miercoles">Miercoles</option>
              <option value="Jueves">Jueves</option><option value="Viernes">Viernes</option>
              <option value="Sabado" selected>Sabado</option><option value="Domingo">Domingo</option><option value="Lunes">Lunes</option>
            </select>`)}
          ${this.field('Hora de Apertura', '<input name="hora_apertura" type="time" value="09:00" required />')}
          ${this.field('Hora de Cierre', '<input name="hora_cierre" type="time" value="16:30" required />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Registrar Hito (SP)</button></div>
        </form>
      </div>

      <div class="card">
        <h2>Eventos Culturales (EVENTO_CULTURAL), Horarios (HITO_HORARIOS_VISITA) y Clasificación</h2>
        <form id="abFormEvento" class="grid-form">
          ${this.field('Hito Anfitrión del Evento', `<select name="id_hito" required>${hitosOpts}</select>`)}
          ${this.field('Nombre del Evento Cultural', '<input name="nom_evento" placeholder="Ej. Velada Patrimonial Nocturna" required />')}
          ${this.field('Fecha de Inicio', '<input name="fecha_inicio" type="date" value="2026-12-20" required />')}
          ${this.field('Fecha de Finalización', '<input name="fecha_fin" type="date" value="2026-12-22" required />')}
          ${this.field('Descripción del Evento', '<input name="descripcion" placeholder="Actividades programadas" />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Programar Evento</button></div>
        </form>
        <div id="abEventosTable" style="margin-bottom:16px;"></div>

        <form id="abFormHorario" class="grid-form">
          ${this.field('Hito (Agregar Horario de Visita)', `<select name="id_hito" required>${hitosOpts}</select>`)}
          ${this.field('Día de la Semana', `
            <select name="dia_semana" required>
              <option value="Lunes">Lunes</option><option value="Martes">Martes</option><option value="Miercoles">Miercoles</option>
              <option value="Jueves">Jueves</option><option value="Viernes">Viernes</option><option value="Sabado">Sabado</option><option value="Domingo">Domingo</option>
            </select>`)}
          ${this.field('Hora Apertura', '<input name="hora_apertura" type="time" value="09:00" required />')}
          ${this.field('Hora Cierre (must > apertura)', '<input name="hora_cierre" type="time" value="17:00" required />')}
          <div class="field-actions"><button type="submit" class="btn-outline">Agregar Horario</button></div>
        </form>
        <div id="abHorariosTable"></div>
      </div>

      <div class="card">
        <h2>Catálogo Territorial Jerárquico (ESTADO → MUNICIPIO → PARROQUIA) y Categorías</h2>
        <div id="abTerritorioSummary"></div>
      </div>
    `;

    this.bindCascade('abHitoEst', 'abHitoMun', 'abHitoPar');
    document.getElementById('abFilterEstado').value = this.state.cod_estado;
    document.getElementById('abFilterOp').value = this.state.estado_op;

    document.getElementById('abBtnBuscar').onclick = () => {
      this.state.page = 1;
      this.state.q = document.getElementById('abSearchQ').value;
      this.state.cod_estado = document.getElementById('abFilterEstado').value;
      this.state.estado_op = document.getElementById('abFilterOp').value;
      this.loadHitos();
    };

    document.getElementById('abFormHito').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      payload.es_libre_acceso = payload.es_libre_acceso === 'true';
      try {
        await ApiClient.request('/api/modulo-ab/hitos', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Hito registrado correctamente mediante sp_registrar_hito_con_horario.');
        await this.loadCatalogs();
        this.renderHitos();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('abFormEvento').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/eventos', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Evento cultural programado correctamente.');
        e.target.reset();
        this.loadEventosYHorarios();
        this.verFichaCC01(this.selectedHitoId);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormHorario').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request(`/api/modulo-ab/hitos/${payload.id_hito}/horarios`, { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Horario de visita agregado correctamente.');
        this.loadEventosYHorarios();
        this.verFichaCC01(this.selectedHitoId);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.initMapWidget();
    await this.loadHitos();
    await this.loadEventosYHorarios();
    this.renderTerritorioSummary();
  },

  async initMapWidget() {
    try {
      const [hAllRes, rAllRes] = await Promise.all([
        ApiClient.request('/api/modulo-ab/hitos?limit=100&sortBy=id_hito&sortDir=ASC'),
        ApiClient.request('/api/modulo-ab/rutas?limit=50').catch(() => ({ data: [] }))
      ]);
      const hitos = hAllRes.data || [];
      let paradas = [];
      try {
        const pRes = await ApiClient.request('/api/modulo-ab/paradas');
        paradas = pRes.data || [];
      } catch {
        paradas = [];
      }

      if (window.MapVenezuela) {
        window.MapVenezuela.init('abVenezuelaMap', {
          hitos,
          paradas,
          onSelectHito: (idHito) => this.verFichaCC01(idHito)
        });
      }

      document.querySelectorAll('[data-region]').forEach((btn) => {
        btn.onclick = () => {
          const reg = (window.VENEZUELA_REGIONS || []).find((r) => r.key === btn.dataset.region);
          if (reg && window.MapVenezuela) window.MapVenezuela.focusRegion(reg.center, reg.zoom);
        };
      });

      const chkPar = document.getElementById('abMapShowParadas');
      if (chkPar) {
        chkPar.onchange = () => {
          if (window.MapVenezuela) window.MapVenezuela.toggleParadas(chkPar.checked);
        };
      }

      const selRuta = document.getElementById('abMapRutaSelect');
      if (selRuta) {
        const rutas = rAllRes.data || [];
        selRuta.innerHTML = '<option value="">(Ninguna ruta trazada)</option>' +
          rutas.map((r) => `<option value="${r.id_ruta}">#${r.id_ruta} ${this.esc(r.nombre_ruta)} (${this.esc(r.tipo_ruta)})</option>`).join('');
        selRuta.onchange = async () => {
          if (!selRuta.value) {
            if (window.MapVenezuela) window.MapVenezuela.drawRouteSequence([]);
            return;
          }
          try {
            const seqRes = await ApiClient.request(`/api/modulo-ab/rutas/${selRuta.value}/secuencia`);
            if (window.MapVenezuela) window.MapVenezuela.drawRouteSequence(seqRes.data || []);
          } catch (err) {
            ApiClient.showAlert(err.message, true);
          }
        };
      }

      const firstId = hitos.length ? hitos[0].id_hito : 1;
      await this.verFichaCC01(this.selectedHitoId || firstId);
    } catch (err) {
      const panel = document.getElementById('abFichaCC01Panel');
      if (panel) panel.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  },

  async loadHitos() {
    const qs = new URLSearchParams(this.state).toString();
    const wrap = document.getElementById('abHitosTable');
    if (!wrap) return;
    try {
      const res = await ApiClient.request(`/api/modulo-ab/hitos?${qs}`);
      const rows = res.data || [];
      const arrow = (col) => (this.state.sortBy === col ? (this.state.sortDir === 'ASC' ? ' ▲' : ' ▼') : '');
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="id_hito">ID${arrow('id_hito')}</th>
              <th data-sort="nombre">Hito${arrow('nombre')}</th>
              <th data-sort="cod_estado">Territorio${arrow('cod_estado')}</th>
              <th data-sort="elevacion">Elevación${arrow('elevacion')}</th>
              <th data-sort="estado_op">Estatus${arrow('estado_op')}</th>
              <th>Acciones CRUD-01 / CC-01</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>${r.id_hito}</td>
                <td><strong>${this.esc(r.nombre)}</strong><br><small>${this.esc(r.nombre_par)} • ${r.es_libre_acceso ? 'Libre acceso' : 'Con pase'}</small></td>
                <td>${this.esc(r.estado_nombre)} / ${this.esc(r.nombre_mun)}</td>
                <td>${r.elevacion} m</td>
                <td>${this.estadoBadge(r.estado_op)}</td>
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.verFichaCC01(${r.id_hito}, true)">Ficha CC-01 + Mapa</button>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.cambiarEstadoHito(${r.id_hito}, '${r.estado_op === 'Operativo' ? 'Restauracion' : 'Operativo'}')">Alternar Estado</button>
                  <button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.cerrarHito(${r.id_hito})">Borrado Lógico</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${res.page} (${res.total} hitos)</span>
          <div>
            <button id="abPrev" class="btn-outline" ${res.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button id="abNext" class="btn-outline" ${res.page * res.limit >= res.total ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          this.state.sortDir = (this.state.sortBy === col && this.state.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.state.sortBy = col;
          this.loadHitos();
        };
      });
      document.getElementById('abPrev').onclick = () => { if (this.state.page > 1) { this.state.page--; this.loadHitos(); } };
      document.getElementById('abNext').onclick = () => { if (res.page * res.limit < res.total) { this.state.page++; this.loadHitos(); } };
    } catch (err) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  },

  async verFichaCC01(id, focusOnMap = false) {
    this.selectedHitoId = Number(id);
    const panel = document.getElementById('abFichaCC01Panel');
    if (!panel) return;
    try {
      const res = await ApiClient.request(`/api/modulo-ab/hitos/${id}/ficha-cc01`);
      const d = res.data;
      if (focusOnMap && window.MapVenezuela && d.latitud && d.longitud) {
        window.MapVenezuela.focusRegion([Number(d.latitud), Number(d.longitud)], 16);
      }

      const horariosHtml = (d.horarios || []).length
        ? d.horarios.map((h) => `<li><strong>${this.esc(h.dia_semana)}:</strong> ${h.hora_apertura} – ${h.hora_cierre}</li>`).join('')
        : `<li>${d.secciones_restringidas?.horarios ? 'Restringido por RBAC' : 'Sin horarios registrados (acceso abierto 24h)'}</li>`;

      const eventosHtml = (d.eventos || []).length
        ? d.eventos.map((e) => `<li><strong>${this.esc(e.nom_evento)}</strong> (${String(e.fecha_inicio).slice(0, 10)} al ${String(e.fecha_fin).slice(0, 10)})</li>`).join('')
        : `<li>${d.secciones_restringidas?.eventos ? 'Restringido por RBAC' : 'Sin eventos próximos'}</li>`;

      const paradasHtml = (d.paradas_inmediatas || []).length
        ? d.paradas_inmediatas.map((p) => `<li>🚌 <strong>${this.esc(p.nombre_parada)}</strong> <code>(${this.esc(p.cod_terminal)})</code> (${this.esc(p.modalidad)}) a <strong>${p.distancia_metros} m</strong> — ${p.accesibilidad ? 'PMR ✓' : 'Sin PMR'}</li>`).join('')
        : '<li>Sin paradas inmediatas &le; 500 m</li>';

      const anclajesHtml = (d.anclajes_ra || []).length
        ? d.anclajes_ra.map((a) => `<li>🥽 Anclaje #${a.num_anclaje}: <code>${this.esc(a.cod_recurso)}</code> (${this.esc(a.formato)}, radio ${a.radio_act} m, azimut ${a.azimut}°)</li>`).join('')
        : `<li>${d.secciones_restringidas?.anclajes_ra ? 'Restringido por RBAC' : 'Sin modelos 3D anclados'}</li>`;

      const firstAnchor = (d.anclajes_ra || [])[0];
      panel.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">
          <h3 style="margin:0;color:var(--primary);">#${d.id_hito} ${this.esc(d.nombre_hito)}</h3>
          ${this.estadoBadge(d.estado_op)}
        </div>
        <p style="font-size:0.83rem;margin:6px 0;">${this.esc(d.descripcion || 'Sin descripción')}</p>
        <p style="font-size:0.8rem;color:var(--muted);margin:4px 0;">
          <strong>Territorio:</strong> ${this.esc(d.estado)} / ${this.esc(d.nombre_mun)} / ${this.esc(d.nombre_par)}<br>
          <strong>Geodesia (SQL):</strong> Lat ${d.latitud}, Lon ${d.longitud}, Elev ${d.elevacion} m<br>
          <strong>Modalidad:</strong> ${d.es_libre_acceso ? 'Libre acceso público' : 'Requiere Credencial de Acceso (CRUD-06)'}<br>
          <strong>Categorías:</strong> ${this.esc(d.categorias)}<br>
          <strong>Rutas asociadas:</strong> ${this.esc(d.rutas_asociadas)}
        </p>
        ${d.reputacion ? `<p style="font-size:0.8rem;margin:4px 0;"><strong>Reputación Verificada (CC-08):</strong> ${d.reputacion.promedio_estrellas} ★ / Seguridad ${d.reputacion.promedio_seguridad} ★ (${d.reputacion.total_verificadas} reseñas)</p>` : ''}
        <hr style="border:none;border-top:1px solid #cbd5e1;margin:8px 0;">
        <div style="font-size:0.79rem;">
          <strong>Horarios de Visita:</strong><ul style="margin:3px 0 8px 18px;padding:0;">${horariosHtml}</ul>
          <strong>Eventos Culturales:</strong><ul style="margin:3px 0 8px 18px;padding:0;">${eventosHtml}</ul>
          <strong>Paradas Inmediatas (&le; 500 m):</strong><ul style="margin:3px 0 8px 18px;padding:0;">${paradasHtml}</ul>
          <strong>Anclajes RA 3D:</strong><ul style="margin:3px 0 8px 18px;padding:0;">${anclajesHtml}</ul>
          ${(d.servicios_parroquia || []).length ? `<strong>Servicios Comerciales en ${this.esc(d.nombre_par)}:</strong><ul style="margin:3px 0 8px 18px;padding:0;">${d.servicios_parroquia.map((s) => `<li>${this.esc(s.nombre_servicio)} (${this.esc(s.razon_social)}) — Bs ${s.precio_referencial_bs}</li>`).join('')}</ul>` : ''}
        </div>
        ${firstAnchor ? `<button type="button" class="btn-primary" style="width:100%;margin-top:6px;" onclick="ModuloABView.abrirEnVisorRA(${firstAnchor.latitud_anc}, ${firstAnchor.longitud_anc}, 1.70)">Abrir Hito en Visor RA 3D Real</button>` : ''}
      `;
    } catch (err) {
      panel.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  },

  abrirEnVisorRA(lat, lon, alt) {
    this.arPos = { lat: Number(lat) - 0.00008, lon: Number(lon), alt: Number(alt) || 1.70 };
    this.subtab = 'ra';
    const btn = document.querySelector('[data-ab-sub="ra"]');
    if (btn) btn.click();
  },

  async cambiarEstadoHito(id, estado) {
    try {
      await ApiClient.request(`/api/modulo-ab/hitos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado_op: estado }) });
      ApiClient.showAlert(`Estado del hito #${id} actualizado a "${estado}".`);
      this.renderHitos();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async cerrarHito(id) {
    try {
      await ApiClient.request(`/api/modulo-ab/hitos/${id}`, { method: 'DELETE' });
      ApiClient.showAlert(`Borrado lógico ejecutado: hito #${id} marcado como "Cerrado permanente".`);
      this.renderHitos();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async loadEventosYHorarios() {
    const evWrap = document.getElementById('abEventosTable');
    const hoWrap = document.getElementById('abHorariosTable');
    if (evWrap) {
      try {
        const res = await ApiClient.request('/api/modulo-ab/eventos');
        const rows = res.data || [];
        evWrap.innerHTML = `
          <table>
            <thead><tr><th>ID</th><th>Evento Cultural</th><th>Hito</th><th>Fecha Inicio</th><th>Fecha Fin</th><th>Descripción</th></tr></thead>
            <tbody>
              ${rows.map((e) => `<tr><td>${e.id_evento}</td><td><strong>${this.esc(e.nom_evento)}</strong></td><td>${this.esc(e.nombre_hito)}</td><td>${String(e.fecha_inicio).slice(0, 10)}</td><td>${String(e.fecha_fin).slice(0, 10)}</td><td>${this.esc(e.descripcion || '-')}</td></tr>`).join('')}
            </tbody>
          </table>`;
      } catch (err) { evWrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
    }
    if (hoWrap) {
      try {
        const res = await ApiClient.request('/api/modulo-ab/horarios');
        const rows = res.data || [];
        hoWrap.innerHTML = `
          <table>
            <thead><tr><th>Hito</th><th>Día</th><th>Apertura</th><th>Cierre</th></tr></thead>
            <tbody>
              ${rows.map((h) => `<tr><td>${this.esc(h.nombre_hito)}</td><td>${this.esc(h.dia_semana)}</td><td>${String(h.hora_apertura).slice(0, 5)}</td><td>${String(h.hora_cierre).slice(0, 5)}</td></tr>`).join('')}
            </tbody>
          </table>`;
      } catch (err) { hoWrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
    }
  },

  renderTerritorioSummary() {
    const el = document.getElementById('abTerritorioSummary');
    if (!el) return;
    const ests = this.catalogs.estados || [];
    const muns = this.catalogs.municipios || [];
    const pars = this.catalogs.parroquias || [];
    const cats = this.catalogs.categorias || [];
    if (!ests.length) {
      el.innerHTML = '<p style="color:var(--err);">El rol RBAC activo no tiene acceso al catálogo territorial.</p>';
      return;
    }
    el.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px;">
        <div>
          <h3>Parroquias Cubiertas (${pars.length})</h3>
          <table><thead><tr><th>Estado</th><th>Municipio</th><th>Parroquia</th></tr></thead>
          <tbody>${pars.map((p) => `<tr><td>${this.esc(p.cod_estado)}</td><td>${this.esc(p.nombre_mun)}</td><td>${this.esc(p.nombre_par)}</td></tr>`).join('')}</tbody></table>
        </div>
        <div>
          <h3>Categorías Patrimoniales (${cats.length})</h3>
          <table><thead><tr><th>Código</th><th>Nombre</th><th>Descripción</th></tr></thead>
          <tbody>${cats.map((c) => `<tr><td><code>${this.esc(c.cod_cat)}</code></td><td>${this.esc(c.nombre_cat)}</td><td>${this.esc(c.descripcion || '-')}</td></tr>`).join('')}</tbody></table>
        </div>
      </div>
      <p style="font-size:0.8rem;color:var(--muted);margin-top:8px;">Resumen cargado desde PostgreSQL: ${ests.length} Estados, ${muns.length} Municipios, ${pars.length} Parroquias y ${cats.length} Categorías.</p>
    `;
  },

  // ============================================================================
  // SUB-PESTAÑA 2: VISOR RA 3D REAL + CRUD-02 ANCLAJES + CATALOGO RECURSO_3D
  // ============================================================================
  async renderRA() {
    const ws = document.getElementById('abWorkspace');
    const hitosOpts = (this.catalogs.hitos || []).map(
      (h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)} (${this.esc(h.estado_op)})</option>`
    ).join('');
    const recOpts = (this.catalogs.recursos || []).map(
      (r) => `<option value="${this.esc(r.cod_recurso)}">${this.esc(r.cod_recurso)} (${this.esc(r.formato)}, ${r.peso_mb} MB)</option>`
    ).join('');

    ws.innerHTML = `
      <div class="card">
        <h2>Visor Interactivo de Realidad Aumentada 3D (WebRTC + Proyección CC-03 PostgreSQL)</h2>
        <div class="toolbar">
          <button type="button" id="arBtnCam" class="btn-primary">Activar Cámara Real (WebRTC)</button>
          <button type="button" id="arBtnCamOff" class="btn-outline">Apagar Cámara</button>
          <button type="button" id="arBtnGPS" class="btn-outline">Usar Mi GPS Real</button>
          <button type="button" id="arBtnAutoLook" class="btn-secondary">Apuntar Brújula al Anclaje</button>
          <span id="arCamStatus" style="font-size:0.8rem;color:var(--muted);">Fondo: Horizonte Geodésico 360° (cámara apagada)</span>
        </div>

        <div id="arPresetsBar" class="toolbar" style="margin-bottom:8px;"></div>

        <div class="grid-form">
          ${this.field('Latitud del Turista (GPS)', `<input id="cc03Lat" type="number" step="0.000001" value="${this.arPos.lat.toFixed(6)}" />`)}
          ${this.field('Longitud del Turista (GPS)', `<input id="cc03Lon" type="number" step="0.000001" value="${this.arPos.lon.toFixed(6)}" />`)}
          ${this.field('Altitud del Observador (m)', `<input id="cc03Alt" type="number" step="0.01" value="${this.arPos.alt.toFixed(2)}" />`)}
          ${this.field('Orientación Brújula (0°..360°)', `<input id="arHeading" type="range" min="0" max="360" step="1" value="0" />`, '<span id="arHeadingVal">0° (Norte)</span>')}
          ${this.field('Inclinación / Pitch (-45°..45°)', `<input id="arPitch" type="range" min="-45" max="45" step="1" value="4" />`, '<span id="arPitchVal">4°</span>')}
          <div class="field-actions"><button id="abRunCC03" class="btn-primary">Actualizar Telemetría CC-03</button></div>
        </div>

        <div class="toolbar">
          <button type="button" class="btn-outline" data-step="N">Caminar +5m Norte</button>
          <button type="button" class="btn-outline" data-step="S">Caminar +5m Sur</button>
          <button type="button" class="btn-outline" data-step="E">Caminar +5m Este</button>
          <button type="button" class="btn-outline" data-step="O">Caminar +5m Oeste</button>
        </div>

        <div class="ar-stage">
          <video id="arVideo" autoplay playsinline muted></video>
          <canvas id="arCanvas"></canvas>
          <div class="ar-hud-bar">
            <span id="arHudCoords">Posición: ${this.arPos.lat.toFixed(6)}, ${this.arPos.lon.toFixed(6)} | Alt ${this.arPos.alt.toFixed(2)} m</span>
            <span id="arHudCount">Modelos activos en radio: 0</span>
          </div>
        </div>

        <div id="abCC03Table" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <h2>CRUD-02 (Gabriel): Anclajes de Realidad Aumentada (Triggers RE-02 y RE-04)</h2>
        <form id="abFormRA" class="grid-form">
          ${this.field('Hito Asociado (RE-02: solo Operativo)', `<select name="id_hito" required>${hitosOpts}</select>`)}
          ${this.field('N° de Anclaje (RE-04: 1 a 10 máx.)', '<input name="num_anclaje" type="number" min="1" max="10" value="3" required />')}
          ${this.field('Radio de Activación (metros)', '<input name="radio_act" type="number" step="0.01" value="20.00" required />')}
          ${this.field('Altitud sobre el Suelo (metros)', '<input name="altitud_suelo" type="number" step="0.01" value="2.00" required />')}
          ${this.field('Escala Visual (0.10 .. 10.00)', '<input name="escala_vis" type="number" step="0.01" min="0.10" max="10.00" value="1.00" required />')}
          ${this.field('Azimut Orientación (0° .. 360°)', '<input name="azimut" type="number" step="0.01" min="0" max="360" value="180.00" required />')}
          ${this.field('Inclinación / Pitch (-90° .. 90°)', '<input name="inclinacion" type="number" step="0.01" min="-90" max="90" value="0.00" required />')}
          ${this.field('Rotación Axial (0° .. 360°)', '<input name="rotacion" type="number" step="0.01" min="0" max="360" value="0.00" required />')}
          ${this.field('Latitud del Anclaje (VE)', '<input name="latitud_anc" type="number" step="0.000001" value="10.511400" required />')}
          ${this.field('Longitud del Anclaje (VE)', '<input name="longitud_anc" type="number" step="0.000001" value="-66.912200" required />')}
          ${this.field('Modelo 3D Asociado (RECURSO_3D)', `<select name="cod_recurso" required>${recOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Agregar Anclaje RA</button></div>
        </form>
        <div id="abRATable"></div>
      </div>

      <div class="card">
        <h2>Catálogo de Recursos 3D (RECURSO_3D — Trigger/Check RE-05: .glb/.usdz y &le; 25 MB)</h2>
        <form id="abFormRecurso3D" class="grid-form">
          ${this.field('Código del Recurso 3D', '<input name="cod_recurso" placeholder="Ej. 3D-CORO-07" required />')}
          ${this.field('Formato Digital (RE-05)', '<select name="formato"><option value=".glb">.glb (glTF binario)</option><option value=".usdz">.usdz (Apple AR)</option></select>')}
          ${this.field('Peso del Archivo en MB (máx. 25.00)', '<input name="peso_mb" type="number" step="0.01" value="12.50" required />')}
          ${this.field('URL del Modelo 3D', '<input name="url_recurso" placeholder="https://cdn.rutasvenezuela.ve/3d/modelo.glb" required />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Registrar Recurso 3D</button></div>
        </form>
        <div id="abRecursos3DTable"></div>
      </div>
    `;

    if (window.ArViewer) window.ArViewer.mount('arCanvas', 'arVideo');

    const runCC03 = async (autoLook = false) => {
      const lat_u = Number(document.getElementById('cc03Lat').value);
      const lon_u = Number(document.getElementById('cc03Lon').value);
      const alt_u = Number(document.getElementById('cc03Alt').value);
      this.arPos = { lat: lat_u, lon: lon_u, alt: alt_u };
      document.getElementById('arHudCoords').textContent = `Posición: ${lat_u.toFixed(6)}, ${lon_u.toFixed(6)} | Alt ${alt_u.toFixed(2)} m`;
      const out = document.getElementById('abCC03Table');

      try {
        const res = await ApiClient.request(`/api/modulo-ab/ra/proyeccion-cc03?lat_u=${lat_u}&lon_u=${lon_u}&alt_u=${alt_u}`);
        const rows = res.data || [];
        document.getElementById('arHudCount').textContent = `Modelos activos en radio (PostgreSQL CC-03): ${rows.length}`;
        if (window.ArViewer) {
          window.ArViewer.setSceneData(rows, this.arPos);
          if (autoLook && rows.length) {
            const b = Math.round(window.ArViewer.bearingDeg(lat_u, lon_u, Number(rows[0].latitud_anc), Number(rows[0].longitud_anc)));
            window.ArViewer.camera.heading = b;
            document.getElementById('arHeading').value = b;
            document.getElementById('arHeadingVal').textContent = `${b}°`;
          }
        }
        out.innerHTML = rows.length
          ? `<table><thead><tr><th>Hito</th><th>Anclaje</th><th>Recurso 3D</th><th>Azimut / Escala</th><th>Radio</th><th>Distancia 3D SQL (m)</th></tr></thead><tbody>
              ${rows.map((r) => `<tr><td><strong>${this.esc(r.hito)}</strong></td><td>#${r.num_anclaje}</td><td><code>${this.esc(r.cod_recurso)}</code> (${this.esc(r.formato)})</td><td>${r.azimut}° / x${r.escala_vis}</td><td>${r.radio_act} m</td><td><strong>${r.distancia_euclidiana_3d_m} m</strong></td></tr>`).join('')}
             </tbody></table>`
          : '<p style="color:var(--muted);">No hay modelos RA dentro del radio de activación desde esta ubicación.</p>';
      } catch (err) {
        out.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
      }
    };

    document.getElementById('abRunCC03').onclick = () => runCC03(false);
    document.getElementById('arBtnAutoLook').onclick = () => runCC03(true);
    document.getElementById('arBtnCam').onclick = () => window.ArViewer.startCamera();
    document.getElementById('arBtnCamOff').onclick = () => window.ArViewer.stopCamera();
    document.getElementById('arBtnGPS').onclick = () => {
      window.ArViewer.useDeviceGPS((lat, lon, alt) => {
        document.getElementById('cc03Lat').value = lat;
        document.getElementById('cc03Lon').value = lon;
        document.getElementById('cc03Alt').value = alt;
        runCC03(true);
      });
    };

    document.getElementById('arHeading').oninput = (e) => {
      const val = Number(e.target.value);
      window.ArViewer.camera.heading = val;
      document.getElementById('arHeadingVal').textContent = `${val}°`;
    };
    document.getElementById('arPitch').oninput = (e) => {
      const val = Number(e.target.value);
      window.ArViewer.camera.pitch = val;
      document.getElementById('arPitchVal').textContent = `${val}°`;
    };

    document.querySelectorAll('[data-step]').forEach((btn) => {
      btn.onclick = () => {
        const delta = 0.000045; // ~5 metros geodésicos
        let lat = Number(document.getElementById('cc03Lat').value);
        let lon = Number(document.getElementById('cc03Lon').value);
        if (btn.dataset.step === 'N') lat += delta;
        if (btn.dataset.step === 'S') lat -= delta;
        if (btn.dataset.step === 'E') lon += delta;
        if (btn.dataset.step === 'O') lon -= delta;
        document.getElementById('cc03Lat').value = lat.toFixed(6);
        document.getElementById('cc03Lon').value = lon.toFixed(6);
        runCC03(false);
      };
    });

    document.getElementById('abFormRA').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/ra/anclajes', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Anclaje RA agregado correctamente.');
        this.loadAnclajes(runCC03);
        runCC03(false);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormRecurso3D').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/ra/recursos', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Recurso 3D registrado correctamente.');
        await this.loadCatalogs();
        this.renderRA();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadAnclajes(runCC03);
    await this.loadRecursos3D();
    await runCC03(true);
  },

  async loadAnclajes(runCC03) {
    const wrap = document.getElementById('abRATable');
    const presets = document.getElementById('arPresetsBar');
    if (!wrap) return;
    try {
      const res = await ApiClient.request('/api/modulo-ab/ra/anclajes');
      const rows = res.data || [];
      if (presets) {
        presets.innerHTML = '<strong style="font-size:0.8rem;">Teletransportar Cámara RA al Hito:</strong>' +
          rows.map((a) => `<button type="button" class="btn-outline" style="padding:4px 8px;font-size:0.75rem;" data-jump-lat="${(Number(a.latitud_anc) - 0.00008).toFixed(6)}" data-jump-lon="${Number(a.longitud_anc).toFixed(6)}">${this.esc(a.nombre_hito)} (#${a.num_anclaje})</button>`).join('');
        presets.querySelectorAll('[data-jump-lat]').forEach((b) => {
          b.onclick = () => {
            document.getElementById('cc03Lat').value = b.dataset.jumpLat;
            document.getElementById('cc03Lon').value = b.dataset.jumpLon;
            runCC03(true);
          };
        });
      }
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Hito</th><th>N°</th><th>Recurso 3D</th><th>Radio (m)</th><th>Altitud</th><th>Azimut / Escala</th><th>Coordenadas Anclaje</th><th>Acción</th></tr></thead>
          <tbody>
            ${rows.map((a) => `
              <tr>
                <td><strong>${this.esc(a.nombre_hito)}</strong> (#${a.id_hito})</td>
                <td>${a.num_anclaje}</td>
                <td><code>${this.esc(a.cod_recurso)}</code> (${this.esc(a.formato)})</td>
                <td>${a.radio_act} m</td><td>${a.altitud_suelo} m</td><td>${a.azimut}° / x${a.escala_vis}</td>
                <td>${a.latitud_anc}, ${a.longitud_anc}</td>
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.74rem;" onclick="ModuloABView.enfocarAnclaje(${a.latitud_anc}, ${a.longitud_anc})">Enfocar en Visor</button>
                  <button class="btn-secondary" style="padding:3px 7px;font-size:0.74rem;" onclick="ModuloABView.eliminarAnclaje(${a.id_hito},${a.num_anclaje})">Eliminar</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
  },

  enfocarAnclaje(lat, lon) {
    document.getElementById('cc03Lat').value = (Number(lat) - 0.00008).toFixed(6);
    document.getElementById('cc03Lon').value = Number(lon).toFixed(6);
    document.getElementById('arBtnAutoLook').click();
  },

  async loadRecursos3D() {
    const wrap = document.getElementById('abRecursos3DTable');
    if (!wrap) return;
    try {
      const res = await ApiClient.request('/api/modulo-ab/ra/recursos');
      const rows = res.data || [];
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Código</th><th>Formato</th><th>Peso (MB)</th><th>URL del Modelo 3D</th></tr></thead>
          <tbody>
            ${rows.map((r) => `<tr><td><strong>${this.esc(r.cod_recurso)}</strong></td><td>${this.esc(r.formato)}</td><td>${r.peso_mb} MB</td><td><code>${this.esc(r.url_recurso)}</code></td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
  },

  async eliminarAnclaje(id_hito, num) {
    try {
      await ApiClient.request(`/api/modulo-ab/ra/anclajes/${id_hito}/${num}`, { method: 'DELETE' });
      ApiClient.showAlert('Anclaje RA eliminado.');
      this.renderRA();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  // ============================================================================
  // SUB-PESTAÑA 3: CRUD-03 RUTAS 7A, SECUENCIA XOR Y CC-02
  // ============================================================================
  async renderRutas() {
    const ws = document.getElementById('abWorkspace');
    const estOpts = (this.catalogs.estados || []).map((e) => `<option value="${this.esc(e.cod_estado)}">${this.esc(e.cod_estado)} — ${this.esc(e.nombre)}</option>`).join('');
    const hitosOpts = (this.catalogs.hitos || []).map((h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)} (${this.esc(h.cod_estado)}/${this.esc(h.nombre_mun)})</option>`).join('');
    const parOpts = (this.catalogs.paradas || []).map((p) => `<option value="${this.esc(p.cod_terminal)}">${this.esc(p.cod_terminal)} — ${this.esc(p.nombre_parada)} (${p.accesibilidad ? 'PMR' : 'Sin PMR'})</option>`).join('');

    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-03 (Gabriel): Explorador de Rutas 7A (Paginado, Filtros y Secuencia XOR)</h2>
        <div class="toolbar">
          ${this.field('Buscar por nombre de ruta', `<input id="abRutaSearch" placeholder="Nombre de ruta..." value="${this.esc(this.rutaState.q)}" />`)}
          ${this.field('Dificultad', `
            <select id="abRutaDif">
              <option value="">Todas las Dificultades</option>
              <option value="Accesible">Accesible</option><option value="Baja">Baja</option>
              <option value="Media">Media</option><option value="Alta">Alta</option>
            </select>`)}
          ${this.field('Tipo de Ruta (7A)', `
            <select id="abRutaTipo">
              <option value="">Todos los Tipos (7A)</option>
              <option value="Fija">Fija</option><option value="Dinamica">Dinámica</option>
            </select>`)}
          <div class="field-actions"><button id="abBtnFiltrarRutas" class="btn-primary">Filtrar Rutas</button></div>
        </div>
        <div id="abRutasTable"></div>
        <div id="abSecuenciaOut" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <h2>Agregar Escala a Secuencia XOR de Ruta (Triggers RE-06, RE-07, RE-08, RE-10, RE-13)</h2>
        <form id="abFormSecuencia" class="grid-form">
          ${this.field('ID de Ruta Destino', '<input name="id_ruta" id="abSeqRutaId" type="number" min="1" value="1" required />')}
          ${this.field('N° Secuencia (consecutivo RE-10)', '<input name="num_secuencia" type="number" min="1" value="5" required />')}
          ${this.field('Desnivel Acumulado (m)', '<input name="desnivel_acum" type="number" step="0.01" value="0.00" required />')}
          ${this.field('Tiempo en Escala (minutos)', '<input name="tiempo_escala" type="number" min="0" value="15" required />')}
          ${this.field('Tipo de Nodo XOR (RE-06)', '<select id="abSeqXorTipo"><option value="hito">Hito Patrimonial</option><option value="parada">Parada de Transporte</option></select>')}
          ${this.field('Hito (si Tipo = Hito)', `<select id="abSeqHitoSel">${hitosOpts}</select>`)}
          ${this.field('Parada (si Tipo = Parada)', `<select id="abSeqParSel">${parOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Agregar Escala XOR</button></div>
        </form>
      </div>

      <div class="card">
        <h2>Crear Ruta Fija 7A vía SP (sp_crear_ruta_fija_inicial)</h2>
        <form id="abFormRutaFija" class="grid-form">
          ${this.field('Nombre Único de la Ruta', '<input name="nombre_ruta" placeholder="Ej. Ruta Colonial Libertador" required />')}
          ${this.field('Descripción', '<input name="descripcion" placeholder="Descripción del recorrido" required />')}
          ${this.field('Dificultad', '<select name="dificultad"><option value="Baja">Baja</option><option value="Accesible">Accesible</option><option value="Media">Media</option><option value="Alta">Alta</option></select>')}
          ${this.field('Duración Estimada (min)', '<input name="duracion_est_min" type="number" min="1" value="90" required />')}
          ${this.field('Distancia Total (km)', '<input name="distancia_total_km" type="number" step="0.01" min="0.1" value="2.50" required />')}
          ${this.field('Costo Estimado (Bs)', '<input name="costo_est" type="number" step="0.01" min="0" value="15.00" required />')}
          ${this.field('Estado de Inicio', `<select id="abRfEst" name="cod_estado_inicio" required>${estOpts}</select>`)}
          ${this.field('Municipio de Inicio (RE-07)', '<select id="abRfMun" name="nombre_mun_inicio" required></select>')}
          ${this.field('Horario de Salida', '<input name="horario_salida" type="time" value="09:30" required />')}
          ${this.field('Guía Curador Asignado', '<input name="guia_curador" value="Lic. Carlos Mendoza" required />')}
          ${this.field('Cupo Máximo de Participantes', '<input name="cupo_maximo" type="number" min="1" value="20" required />')}
          ${this.field('Hito de Origen (Escala #1)', `<select name="id_hito_origen" required>${hitosOpts}</select>`)}
          ${this.field('Parada de Escalada #2', `<select name="cod_terminal_escala" required>${parOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Crear Ruta Fija (SP)</button></div>
        </form>
      </div>

      <div class="card">
        <h2>Crear Ruta Dinámica 7A vía SP (sp_crear_ruta_dinamica_inicial)</h2>
        <form id="abFormRutaDinamica" class="grid-form">
          ${this.field('Nombre Único de la Ruta', '<input name="nombre_ruta" placeholder="Ej. Paseo Peatonal Altamira" required />')}
          ${this.field('Descripción', '<input name="descripcion" placeholder="Descripción autoguiada" required />')}
          ${this.field('Dificultad', '<select name="dificultad"><option value="Baja">Baja</option><option value="Accesible">Accesible</option><option value="Media">Media</option><option value="Alta">Alta</option></select>')}
          ${this.field('Duración Estimada (min)', '<input name="duracion_est_min" type="number" min="1" value="60" required />')}
          ${this.field('Distancia Total (km)', '<input name="distancia_total_km" type="number" step="0.01" min="0.1" value="1.40" required />')}
          ${this.field('Costo Estimado (Bs)', '<input name="costo_est" type="number" step="0.01" min="0" value="10.00" required />')}
          ${this.field('Estado de Inicio', `<select id="abRdEst" name="cod_estado_inicio" required>${estOpts}</select>`)}
          ${this.field('Municipio de Inicio (RE-07)', '<select id="abRdMun" name="nombre_mun_inicio" required></select>')}
          ${this.field('Preferencia Transporte', '<select name="preferencia_transporte"><option value="Peatonal">Peatonal</option><option value="Metro">Metro</option><option value="Bus">Bus</option><option value="Mixto">Mixto</option></select>')}
          ${this.field('Ritmo de Caminata', '<select name="ritmo_caminata"><option value="Normal">Normal</option><option value="Pausado">Pausado</option><option value="Rapido">Rapido</option></select>')}
          ${this.field('Hito de Origen (Escala #1)', `<select name="id_hito_origen" required>${hitosOpts}</select>`)}
          ${this.field('Parada de Escala #2', `<select name="cod_terminal_escala" required>${parOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Crear Ruta Dinámica (SP)</button></div>
        </form>
      </div>

      <div class="card">
        <h2>CC-02 (Gabriel): Recomendador de Rutas Accesibles PMR (fn_recomendar_rutas_accesibles)</h2>
        <div class="toolbar">
          ${this.field('Estado', `<select id="cc02Est">${estOpts}</select>`)}
          ${this.field('Municipio', '<select id="cc02Mun"></select>')}
          ${this.field('Duración Máxima (minutos)', '<input id="cc02Dur" type="number" min="10" value="150" />')}
          <div class="field-actions"><button id="abRunCC02" class="btn-primary">Ejecutar CC-02</button></div>
        </div>
        <div id="abCC02Out"></div>
      </div>
    `;

    this.bindCascade('abRfEst', 'abRfMun', null);
    this.bindCascade('abRdEst', 'abRdMun', null);
    this.bindCascade('cc02Est', 'cc02Mun', null);

    document.getElementById('abRutaDif').value = this.rutaState.dificultad;
    document.getElementById('abRutaTipo').value = this.rutaState.tipo_ruta;

    document.getElementById('abBtnFiltrarRutas').onclick = () => {
      this.rutaState.page = 1;
      this.rutaState.q = document.getElementById('abRutaSearch').value;
      this.rutaState.dificultad = document.getElementById('abRutaDif').value;
      this.rutaState.tipo_ruta = document.getElementById('abRutaTipo').value;
      this.loadRutas();
    };

    document.getElementById('abFormSecuencia').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      const tipo = document.getElementById('abSeqXorTipo').value;
      const body = {
        num_secuencia: fd.num_secuencia,
        desnivel_acum: fd.desnivel_acum,
        tiempo_escala: fd.tiempo_escala,
        id_hito: tipo === 'hito' ? document.getElementById('abSeqHitoSel').value : null,
        cod_terminal: tipo === 'parada' ? document.getElementById('abSeqParSel').value : null
      };
      try {
        await ApiClient.request(`/api/modulo-ab/rutas/${fd.id_ruta}/secuencia`, { method: 'POST', body: JSON.stringify(body) });
        ApiClient.showAlert('Escala XOR agregada a SECUENCIA_RUTA.');
        this.verSecuencia(fd.id_ruta);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormRutaFija').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/rutas/fija', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Ruta Fija 7A creada con sus 2 escalas iniciales.');
        e.target.reset();
        this.loadRutas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormRutaDinamica').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/rutas/dinamica', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Ruta Dinámica 7A creada con sus 2 escalas iniciales.');
        e.target.reset();
        this.loadRutas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abRunCC02').onclick = async () => {
      const est = document.getElementById('cc02Est').value;
      const mun = document.getElementById('cc02Mun').value;
      const dur = document.getElementById('cc02Dur').value;
      const out = document.getElementById('abCC02Out');
      try {
        const res = await ApiClient.request(`/api/modulo-ab/rutas/accesibles-cc02?cod_estado=${encodeURIComponent(est)}&nombre_mun=${encodeURIComponent(mun)}&duracion_max=${dur}`);
        const rows = res.data || [];
        out.innerHTML = rows.length
          ? `<table><thead><tr>${Object.keys(rows[0]).map((k) => `<th>${this.esc(k)}</th>`).join('')}</tr></thead><tbody>
              ${rows.map((r) => `<tr>${Object.values(r).map((v) => `<td>${this.esc(v ?? '-')}</td>`).join('')}</tr>`).join('')}
             </tbody></table>`
          : '<p style="color:var(--muted);">No se encontraron rutas accesibles PMR para ese municipio y duración.</p>';
      } catch (err) { out.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
    };

    await this.loadRutas();
  },

  async loadRutas() {
    const qs = new URLSearchParams(this.rutaState).toString();
    const wrap = document.getElementById('abRutasTable');
    if (!wrap) return;
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas?${qs}`);
      const arrow = (col) => (this.rutaState.sortBy === col ? (this.rutaState.sortDir === 'ASC' ? ' ▲' : ' ▼') : '');
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="id_ruta">ID${arrow('id_ruta')}</th>
              <th data-sort="nombre_ruta">Ruta${arrow('nombre_ruta')}</th>
              <th>Tipo 7A y Detalle Subclase</th>
              <th data-sort="dificultad">Dificultad${arrow('dificultad')}</th>
              <th data-sort="duracion_est_min">Duración${arrow('duracion_est_min')}</th>
              <th>Inicio</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            ${(res.data || []).map((r) => `
              <tr>
                <td>${r.id_ruta}</td>
                <td><strong>${this.esc(r.nombre_ruta)}</strong></td>
                <td>${this.esc(r.tipo_ruta)}<br><small>${r.tipo_ruta === 'Fija' ? `${this.esc(r.horario_salida || '')} • ${this.esc(r.guia_curador || '')}` : `${this.esc(r.preferencia_transporte || '')} • ${this.esc(r.ritmo_caminata || '')}`}</small></td>
                <td>${this.esc(r.dificultad)}</td>
                <td>${r.duracion_est_min} min</td>
                <td>${this.esc(r.cod_estado_inicio)} / ${this.esc(r.nombre_mun_inicio)}</td>
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.verSecuencia(${r.id_ruta})">Ver Secuencia XOR</button>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.verCC04(${r.id_ruta})">Paradas CC-04</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${res.page} (${res.total} rutas)</span>
          <div>
            <button id="abRutaPrev" class="btn-outline" ${res.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button id="abRutaNext" class="btn-outline" ${res.page * res.limit >= res.total ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          this.rutaState.sortDir = (this.rutaState.sortBy === col && this.rutaState.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.rutaState.sortBy = col;
          this.loadRutas();
        };
      });
      document.getElementById('abRutaPrev').onclick = () => { if (this.rutaState.page > 1) { this.rutaState.page--; this.loadRutas(); } };
      document.getElementById('abRutaNext').onclick = () => { if (res.page * res.limit < res.total) { this.rutaState.page++; this.loadRutas(); } };
    } catch (err) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
  },

  async verSecuencia(id) {
    const out = document.getElementById('abSecuenciaOut');
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas/${id}/secuencia`);
      const rows = res.data || [];
      out.innerHTML = `
        <h3>Secuencia XOR de Ruta #${id}</h3>
        <table>
          <thead><tr><th>Paso #</th><th>Tipo XOR</th><th>Nombre Hito / Parada</th><th>Tiempo Escala</th><th>Desnivel Acum.</th><th>Coordenadas</th></tr></thead>
          <tbody>
            ${rows.map((s) => `<tr><td>${s.num_secuencia}</td><td>${s.id_hito ? 'Hito Patrimonial' : 'Parada Transporte'}</td><td><strong>${this.esc(s.nombre_hito || s.nombre_parada)}</strong></td><td>${s.tiempo_escala} min</td><td>${s.desnivel_acum} m</td><td>${s.latitud}, ${s.longitud}</td></tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async verCC04(id) {
    const out = document.getElementById('abSecuenciaOut');
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas/${id}/paradas-cc04`);
      const rows = res.data || [];
      out.innerHTML = `
        <h3>CC-04 Paradas Operativas sin Incidencias Activas (Ruta #${id})</h3>
        ${rows.length
          ? `<table><thead><tr><th>Paso #</th><th>Código</th><th>Parada</th><th>Modalidad</th><th>PMR</th><th>Vía</th><th>Condición Vía</th></tr></thead><tbody>
              ${rows.map((p) => `<tr><td>${p.num_secuencia}</td><td><code>${this.esc(p.cod_terminal)}</code></td><td>${this.esc(p.nombre_parada)}</td><td>${this.esc(p.modalidad)}</td><td>${p.accesibilidad ? 'Sí' : 'No'}</td><td>${this.esc(p.nombre_via)}</td><td>${this.estadoBadge(p.tipo_condicion)}</td></tr>`).join('')}
             </tbody></table>`
          : '<p style="color:var(--muted);">No hay paradas operativas libres de incidencias en esta ruta.</p>'}`;
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  // ============================================================================
  // SUB-PESTAÑA 4: CRUD-04 RED VIAL, CONEXIONES VCV, MODOS, PARADAS E INMEDIATAS
  // ============================================================================
  async renderVias() {
    const ws = document.getElementById('abWorkspace');
    const viasOpts = (this.catalogs.vias || []).map((v) => `<option value="${v.id_via}">#${v.id_via} ${this.esc(v.nombre_via)} (${this.esc(v.tipo_infraestructura)})</option>`).join('');
    const hitosOpts = (this.catalogs.hitos || []).map((h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)}</option>`).join('');
    const parOpts = (this.catalogs.paradas || []).map((p) => `<option value="${this.esc(p.cod_terminal)}">${this.esc(p.cod_terminal)} — ${this.esc(p.nombre_parada)}</option>`).join('');

    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-04 (Gabriel): Red Vial, Modos Permitidos (Trigger RE-15) y Condición de Vías</h2>
        <form id="abFormCrearVia" class="grid-form">
          ${this.field('Nombre de la Nueva Vía', '<input name="nombre_via" placeholder="Ej. Bulevar de Sabana Grande" required />')}
          ${this.field('Tipo de Infraestructura', '<select name="tipo_infraestructura"><option value="avenida">avenida</option><option value="calle">calle</option><option value="bulevar">bulevar</option><option value="autopista">autopista</option><option value="sendero_peatonal">sendero_peatonal</option><option value="ciclovia">ciclovia</option></select>')}
          ${this.field('Condición Física Inicial', '<select name="tipo_condicion"><option value="Optima">Optima</option><option value="Regular">Regular</option><option value="Deteriorada">Deteriorada</option><option value="Clausurada">Clausurada</option></select>')}
          ${this.field('Velocidad Máxima (5..120 km/h)', '<input name="velocidad_max_kmh" type="number" min="5" max="120" value="40" required />')}
          <div class="field-actions"><button type="submit" class="btn-outline">Registrar Vía</button></div>
        </form>

        <form id="abFormModoVia" class="grid-form">
          ${this.field('Vía (Seleccionar para asignar modo RE-15)', `<select name="id_via" required>${viasOpts}</select>`)}
          ${this.field('Modo de Transporte a Habilitar', `
            <select name="modo_transporte">
              <option value="peatonal">peatonal</option><option value="bicicleta">bicicleta</option>
              <option value="automovil">automovil</option><option value="bus">bus (RE-15 rechaza en sendero/ciclovía)</option>
              <option value="metrobus">metrobus</option>
            </select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Agregar Modo a Vía</button></div>
        </form>
        <div id="abViasTable"></div>
      </div>

      <div class="card">
        <h2>Grafo de Conexiones Viales (VIA_CONECTA_VIA — Regla RE-09 Irreflexividad)</h2>
        <form id="abFormVcv" class="grid-form">
          ${this.field('Vía de Origen', `<select name="id_via_origen" required>${viasOpts}</select>`)}
          ${this.field('Vía de Destino (debe ser distinta al origen RE-09)', `<select name="id_via_destino" required>${viasOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Conectar Vías</button></div>
        </form>
        <div id="abVcvTable"></div>
      </div>

      <div class="card">
        <h2>Paradas de Transporte Intermodal y Proximidad a Hitos (HITO_PARADA_INMEDIATA — RE-14 &le; 500m)</h2>
        <div id="abParadasTable" style="margin-bottom:16px;"></div>

        <form id="abFormHpi" class="grid-form">
          ${this.field('Hito Patrimonial', `<select name="id_hito" required>${hitosOpts}</select>`)}
          ${this.field('Parada Cercana', `<select name="cod_terminal" required>${parOpts}</select>`)}
          ${this.field('Distancia Caminable en metros (0 < d ≤ 500 RE-14)', '<input name="distancia_metros" type="number" step="0.01" value="120.00" required />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Vincular Parada Inmediata</button></div>
        </form>
        <div id="abHpiTable"></div>
      </div>
    `;

    document.getElementById('abFormCrearVia').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/vias', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Vía creada correctamente.');
        await this.loadCatalogs();
        this.renderVias();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormModoVia').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request(`/api/modulo-ab/vias/${fd.id_via}/modos`, {
          method: 'POST',
          body: JSON.stringify({ modo_transporte: fd.modo_transporte })
        });
        ApiClient.showAlert('Modo asignado correctamente a la vía.');
        this.loadViasYParadas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormVcv').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/vias/conexiones', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Conexión vial registrada en VIA_CONECTA_VIA.');
        this.loadViasYParadas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormHpi').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-ab/hitos/paradas-inmediatas', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Vínculo de parada inmediata registrado.');
        this.loadViasYParadas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadViasYParadas();
  },

  async loadViasYParadas() {
    const viasEl = document.getElementById('abViasTable');
    const parEl = document.getElementById('abParadasTable');
    const vcvEl = document.getElementById('abVcvTable');
    const hpiEl = document.getElementById('abHpiTable');

    try {
      const vRes = await ApiClient.request('/api/modulo-ab/vias');
      viasEl.innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Vía</th><th>Infraestructura</th><th>Condición</th><th>Vel. Máx</th><th>Modos Permitidos</th><th>Cambiar Condición</th></tr></thead>
          <tbody>
            ${(vRes.data || []).map((v) => `
              <tr>
                <td>${v.id_via}</td><td>${this.esc(v.nombre_via)}</td><td>${this.esc(v.tipo_infraestructura)}</td>
                <td>${this.estadoBadge(v.tipo_condicion)}</td><td>${v.velocidad_max_kmh} km/h</td><td>${this.esc(v.modos_permitidos)}</td>
                <td><button class="btn-outline" style="padding:3px 7px;font-size:0.74rem;" onclick="ModuloABView.alternarCondicionVia(${v.id_via}, '${v.tipo_condicion === 'Optima' ? 'Deteriorada' : 'Optima'}')">Alternar Óptima/Det.</button></td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) { viasEl.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }

    try {
      const pRes = await ApiClient.request('/api/modulo-ab/paradas');
      parEl.innerHTML = `
        <table>
          <thead><tr><th>Código</th><th>Parada</th><th>Modalidad</th><th>Estado</th><th>PMR</th><th>Vía</th><th>Acción RE-08 / CC-04</th></tr></thead>
          <tbody>
            ${(pRes.data || []).map((p) => `
              <tr>
                <td><code>${this.esc(p.cod_terminal)}</code></td><td>${this.esc(p.nombre_parada)}</td><td>${this.esc(p.modalidad)}</td>
                <td>${this.estadoBadge(p.estado_operativo)}</td><td>${p.accesibilidad ? 'Sí' : 'No'}</td><td>${this.esc(p.nombre_via)}</td>
                <td><button class="btn-outline" style="padding:3px 7px;font-size:0.74rem;" onclick="ModuloABView.alternarParada('${this.esc(p.cod_terminal)}', '${p.estado_operativo === 'Activa' ? 'En mantenimiento' : 'Activa'}')">Alternar Activa/Mant.</button></td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) { parEl.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }

    try {
      const cRes = await ApiClient.request('/api/modulo-ab/vias/conexiones');
      vcvEl.innerHTML = `
        <table>
          <thead><tr><th>Vía Origen</th><th>Conecta Con →</th><th>Vía Destino</th></tr></thead>
          <tbody>
            ${(cRes.data || []).map((c) => `<tr><td>#${c.id_via_origen} ${this.esc(c.via_origen)}</td><td>→</td><td>#${c.id_via_destino} ${this.esc(c.via_destino)}</td></tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) { vcvEl.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }

    try {
      const hRes = await ApiClient.request('/api/modulo-ab/hitos/paradas-inmediatas');
      hpiEl.innerHTML = `
        <table>
          <thead><tr><th>Hito</th><th>Parada Cercana</th><th>Modalidad</th><th>Distancia</th><th>PMR</th></tr></thead>
          <tbody>
            ${(hRes.data || []).map((x) => `<tr><td>#${x.id_hito} ${this.esc(x.nombre_hito)}</td><td><code>${this.esc(x.cod_terminal)}</code> ${this.esc(x.nombre_parada)}</td><td>${this.esc(x.modalidad)}</td><td>${x.distancia_metros} m</td><td>${x.accesibilidad ? 'Sí' : 'No'}</td></tr>`).join('')}
          </tbody>
        </table>`;
    } catch (err) { hpiEl.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`; }
  },

  async alternarCondicionVia(id, cond) {
    try {
      await ApiClient.request(`/api/modulo-ab/vias/${id}/condicion`, { method: 'PATCH', body: JSON.stringify({ tipo_condicion: cond }) });
      ApiClient.showAlert(`Condición de vía #${id} cambiada a "${cond}".`);
      this.loadViasYParadas();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async alternarParada(cod, estado) {
    try {
      await ApiClient.request(`/api/modulo-ab/paradas/${encodeURIComponent(cod)}/estado`, { method: 'PATCH', body: JSON.stringify({ estado_operativo: estado }) });
      ApiClient.showAlert(`Estado de parada "${cod}" actualizado a "${estado}".`);
      this.loadViasYParadas();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  }
};
