/**
 * CAPA VISTA FRONTEND (MVC) — Módulos A y B
 * Responsable / Autor: Gabriel (INFO-02012 — UCAB)
 * Cubre CRUD-01 (Hitos + CC-01 + borrado lógico), CRUD-02 (RA + CC-03),
 * CRUD-03 (Rutas Fijas/Dinámicas + Secuencia XOR + CC-02) y CRUD-04 (Vías/Paradas + CC-04).
 */
window.ModuloABView = {
  state: { page: 1, limit: 5, sortBy: 'id_hito', sortDir: 'ASC', q: '', cod_estado: '', estado_op: '' },
  rutaState: { page: 1, limit: 5, sortBy: 'id_ruta', sortDir: 'ASC', q: '', dificultad: '', tipo_ruta: '' },
  subtab: 'hitos',

  async mount(container) {
    container.innerHTML = `
      <div class="toolbar" style="margin-bottom:14px;">
        <button class="btn-primary" id="abSubHitos">CRUD-01: Hitos y Ficha CC-01</button>
        <button class="btn-outline" id="abSubRA">CRUD-02: Anclajes RA y Proyección CC-03</button>
        <button class="btn-outline" id="abSubRutas">CRUD-03: Rutas 7A, Secuencia XOR y CC-02</button>
        <button class="btn-outline" id="abSubVias">CRUD-04: Red Vial, Modos y Paradas CC-04</button>
      </div>
      <div id="abWorkspace"></div>
    `;

    const switchSub = (key) => {
      this.subtab = key;
      const map = {
        hitos: () => this.renderHitos(),
        ra: () => this.renderRA(),
        rutas: () => this.renderRutas(),
        vias: () => this.renderVias()
      };
      map[key]();
    };

    document.getElementById('abSubHitos').onclick = () => switchSub('hitos');
    document.getElementById('abSubRA').onclick = () => switchSub('ra');
    document.getElementById('abSubRutas').onclick = () => switchSub('rutas');
    document.getElementById('abSubVias').onclick = () => switchSub('vias');

    switchSub(this.subtab);
  },

  async renderHitos() {
    const ws = document.getElementById('abWorkspace');
    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-01 (Gabriel): Explorador de Hitos Patrimoniales — Paginado, Ordenamiento y Búsqueda</h2>
        <div class="toolbar">
          <input id="abSearchQ" type="text" placeholder="Buscar por nombre o descripción..." value="${this.state.q}" />
          <select id="abFilterEstado">
            <option value="">Todos los Estados</option>
            <option value="DC">Distrito Capital</option>
            <option value="MI">Miranda</option>
            <option value="FA">Falcón</option>
            <option value="ME">Mérida</option>
            <option value="BO">Bolívar</option>
            <option value="SU">Sucre</option>
          </select>
          <select id="abFilterOp">
            <option value="">Todos los Estatus</option>
            <option value="Operativo">Operativo</option>
            <option value="Restauracion">Restauracion</option>
            <option value="Clausurado">Clausurado</option>
            <option value="Cerrado permanente">Cerrado permanente</option>
          </select>
          <button id="abBtnBuscar" class="btn-primary">Buscar</button>
        </div>
        <div id="abHitosTable"></div>
        <pre id="abFichaCC01" style="display:none;background:#f8fafc;padding:10px;border-radius:6px;margin-top:10px;font-size:0.8rem;"></pre>
      </div>

      <div class="card">
        <h2>Registrar Hito vía Stored Procedure (sp_registrar_hito_con_horario)</h2>
        <form id="abFormHito" class="grid-form">
          <input name="nombre" placeholder="Nombre del hito (RE-01 único/parroquia)" required />
          <input name="descripcion" placeholder="Reseña histórica" />
          <input name="latitud" type="number" step="0.000001" value="10.500000" required />
          <input name="longitud" type="number" step="0.000001" value="-66.910000" required />
          <input name="elevacion" type="number" step="0.01" value="900.00" required />
          <select name="cod_estado"><option value="DC">DC</option><option value="MI">MI</option><option value="FA">FA</option><option value="ME">ME</option><option value="BO">BO</option><option value="SU">SU</option></select>
          <input name="nombre_mun" value="Libertador" placeholder="Municipio" required />
          <input name="nombre_par" value="Catedral" placeholder="Parroquia" required />
          <select name="cod_cat"><option value="HIST">HIST</option><option value="ARQ">ARQ</option><option value="NAT">NAT</option><option value="CULT">CULT</option><option value="GAST">GAST</option></select>
          <button type="submit" class="btn-primary">Registrar Hito (SP)</button>
        </form>
      </div>
    `;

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
      payload.dia_semana = 'Sabado';
      payload.hora_apertura = '09:00';
      payload.hora_cierre = '16:00';
      try {
        await ApiClient.request('/api/modulo-ab/hitos', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Hito registrado correctamente mediante sp_registrar_hito_con_horario.');
        e.target.reset();
        this.loadHitos();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    await this.loadHitos();
  },

  async loadHitos() {
    const qs = new URLSearchParams(this.state).toString();
    const wrap = document.getElementById('abHitosTable');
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
                <td><strong>${r.nombre}</strong><br><small>${r.nombre_par}</small></td>
                <td>${r.estado_nombre} / ${r.nombre_mun}</td>
                <td>${r.elevacion} m</td>
                <td>${r.estado_op}</td>
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.verFichaCC01(${r.id_hito})">Ficha CC-01</button>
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
      wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`;
    }
  },

  async verFichaCC01(id) {
    try {
      const res = await ApiClient.request(`/api/modulo-ab/hitos/${id}/ficha-cc01`);
      const pre = document.getElementById('abFichaCC01');
      pre.style.display = 'block';
      pre.textContent = 'CC-01 Ficha Integral del Hito:\n' + JSON.stringify(res.data, null, 2);
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async cambiarEstadoHito(id, estado) {
    try {
      await ApiClient.request(`/api/modulo-ab/hitos/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado_op: estado }) });
      ApiClient.showAlert(`Estado del hito #${id} actualizado a "${estado}".`);
      this.loadHitos();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async cerrarHito(id) {
    try {
      await ApiClient.request(`/api/modulo-ab/hitos/${id}`, { method: 'DELETE' });
      ApiClient.showAlert(`Borrado lógico ejecutado: hito #${id} marcado como "Cerrado permanente".`);
      this.loadHitos();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async renderRA() {
    const ws = document.getElementById('abWorkspace');
    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-02 (Gabriel): Anclajes de Realidad Aumentada (Triggers RE-02 y RE-04)</h2>
        <form id="abFormRA" class="grid-form">
          <input name="id_hito" type="number" value="1" placeholder="ID Hito (Operativo)" required />
          <input name="num_anclaje" type="number" min="1" max="10" value="3" placeholder="N° Anclaje (1..10)" required />
          <input name="radio_act" type="number" step="0.01" value="20.00" placeholder="Radio m" required />
          <input name="altitud_suelo" type="number" step="0.01" value="2.00" placeholder="Altitud suelo m" required />
          <input name="escala_vis" type="number" step="0.01" value="1.00" placeholder="Escala (0.1..10)" required />
          <input name="azimut" type="number" step="0.01" value="180.00" placeholder="Azimut (0..360)" required />
          <input name="inclinacion" type="number" step="0.01" value="0.00" placeholder="Inclinación (-90..90)" required />
          <input name="rotacion" type="number" step="0.01" value="0.00" placeholder="Rotación (0..360)" required />
          <input name="latitud_anc" type="number" step="0.000001" value="10.511400" required />
          <input name="longitud_anc" type="number" step="0.000001" value="-66.912200" required />
          <input name="cod_recurso" value="3D-PANTEON-01" placeholder="Código Recurso 3D" required />
          <button type="submit" class="btn-primary">Agregar Anclaje RA</button>
        </form>
        <div id="abRATable"></div>
      </div>

      <div class="card">
        <h2>CC-03 (Gabriel): Proyección Euclidiana 3D Pura (fn_calcular_distancia_3d_m)</h2>
        <div class="toolbar">
          <input id="cc03Lat" type="number" step="0.000001" value="10.511300" />
          <input id="cc03Lon" type="number" step="0.000001" value="-66.912200" />
          <input id="cc03Alt" type="number" step="0.01" value="1.70" />
          <button id="abRunCC03" class="btn-primary">Calcular Modelos en Radio</button>
        </div>
        <pre id="abCC03Out" style="background:#f8fafc;padding:10px;border-radius:6px;font-size:0.8rem;"></pre>
      </div>
    `;

    document.getElementById('abFormRA').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await ApiClient.request('/api/modulo-ab/ra/anclajes', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries()))
        });
        ApiClient.showAlert('Anclaje RA registrado.');
        this.loadRA();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abRunCC03').onclick = async () => {
      const qs = new URLSearchParams({
        lat_u: document.getElementById('cc03Lat').value,
        lon_u: document.getElementById('cc03Lon').value,
        alt_u: document.getElementById('cc03Alt').value
      });
      try {
        const res = await ApiClient.request(`/api/modulo-ab/ra/proyeccion-cc03?${qs}`);
        document.getElementById('abCC03Out').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadRA();
  },

  async loadRA() {
    const wrap = document.getElementById('abRATable');
    try {
      const res = await ApiClient.request('/api/modulo-ab/ra/anclajes');
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Hito</th><th>#</th><th>Recurso 3D</th><th>Azimut / Inclin.</th><th>Radio</th><th>Acción</th></tr></thead>
          <tbody>
            ${(res.data || []).map((a) => `
              <tr>
                <td>${a.nombre_hito} (${a.estado_op})</td>
                <td>${a.num_anclaje}</td>
                <td>${a.cod_recurso} (${a.formato})</td>
                <td>${a.azimut}° / ${a.inclinacion}°</td>
                <td>${a.radio_act} m</td>
                <td><button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloABView.delRA(${a.id_hito},${a.num_anclaje})">Eliminar</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async delRA(idHito, num) {
    try {
      await ApiClient.request(`/api/modulo-ab/ra/anclajes/${idHito}/${num}`, { method: 'DELETE' });
      ApiClient.showAlert('Anclaje RA eliminado.');
      this.loadRA();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async renderRutas() {
    const ws = document.getElementById('abWorkspace');
    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-03 (Gabriel): Catálogo de Rutas (Opción 7A Navathe) y Motor PMR (CC-02)</h2>
        <div class="toolbar">
          <input id="abRutaQ" type="text" placeholder="Buscar ruta por nombre..." value="${this.rutaState.q}" />
          <select id="abRutaDif">
            <option value="">Todas las Dificultades</option>
            <option value="Accesible">Accesible (PMR)</option>
            <option value="Baja">Baja</option>
            <option value="Media">Media</option>
            <option value="Alta">Alta</option>
          </select>
          <select id="abRutaTipo">
            <option value="">Todos los Subtipos 7A</option>
            <option value="Fija">Fija</option>
            <option value="Dinamica">Dinámica</option>
          </select>
          <button id="abBtnBuscarRuta" class="btn-primary">Filtrar</button>
          <button id="abBtnPMR" class="btn-outline">Ejecutar fn_recomendar_rutas_accesibles('DC','Libertador',150)</button>
        </div>
        <div id="abRutasTable"></div>
        <pre id="abSecuenciaOut" style="display:none;background:#f8fafc;padding:10px;border-radius:6px;margin-top:10px;font-size:0.8rem;"></pre>
      </div>

      <div class="card">
        <h2>Crear Ruta Fija o Dinámica Atómica (sp_crear_ruta_fija_inicial / sp_crear_ruta_dinamica_inicial)</h2>
        <form id="abFormRuta" class="grid-form">
          <select name="tipo_ruta" id="abTipoRutaSel">
            <option value="Fija">Fija (sp_crear_ruta_fija_inicial)</option>
            <option value="Dinamica">Dinámica (sp_crear_ruta_dinamica_inicial)</option>
          </select>
          <input name="nombre_ruta" placeholder="Nombre único de ruta" required />
          <input name="descripcion" placeholder="Descripción" required />
          <select name="dificultad"><option value="Accesible">Accesible (PMR)</option><option value="Baja">Baja</option><option value="Media">Media</option><option value="Alta">Alta</option></select>
          <input name="duracion_est_min" type="number" value="90" placeholder="Duración min" required />
          <input name="distancia_total_km" type="number" step="0.01" value="2.10" placeholder="Km" required />
          <input name="costo_est" type="number" step="0.01" value="15.00" placeholder="Costo Bs" required />
          <input name="cod_estado_inicio" value="DC" required />
          <input name="nombre_mun_inicio" value="Libertador" required />
          <input name="id_hito_origen" type="number" value="1" placeholder="ID Hito Paso 1 (RE-07)" required />
          <input name="cod_terminal_escala" value="MB-PANTEON" placeholder="Cod Terminal Paso 2" required />
          <input name="horario_salida" value="09:30" placeholder="Hora salida (Fija)" />
          <input name="guia_curador" value="Lic. Carlos Mendoza" placeholder="Guía curador (Fija)" />
          <input name="cupo_maximo" type="number" value="18" placeholder="Cupo (Fija)" />
          <select name="preferencia_transporte"><option value="Peatonal">Peatonal</option><option value="Metro">Metro</option><option value="Bus">Bus</option><option value="Mixto">Mixto</option></select>
          <select name="ritmo_caminata"><option value="Normal">Normal</option><option value="Pausado">Pausado</option><option value="Rapido">Rapido</option></select>
          <button type="submit" class="btn-primary">Crear Ruta 7A + Secuencia</button>
        </form>
      </div>
    `;

    document.getElementById('abBtnBuscarRuta').onclick = () => {
      this.rutaState.page = 1;
      this.rutaState.q = document.getElementById('abRutaQ').value;
      this.rutaState.dificultad = document.getElementById('abRutaDif').value;
      this.rutaState.tipo_ruta = document.getElementById('abRutaTipo').value;
      this.loadRutas();
    };

    document.getElementById('abBtnPMR').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-ab/rutas/accesibles-cc02?cod_estado=DC&nombre_mun=Libertador&duracion_max=150');
        const pre = document.getElementById('abSecuenciaOut');
        pre.style.display = 'block';
        pre.textContent = 'CC-02 Rutas Accesibles PMR:\n' + JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('abFormRuta').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      const ep = payload.tipo_ruta === 'Fija' ? '/api/modulo-ab/rutas/fija' : '/api/modulo-ab/rutas/dinamica';
      try {
        await ApiClient.request(ep, { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert(`Ruta ${payload.tipo_ruta} creada atómicamente con su secuencia 1..2.`);
        e.target.reset();
        this.loadRutas();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadRutas();
  },

  async loadRutas() {
    const qs = new URLSearchParams(this.rutaState).toString();
    const wrap = document.getElementById('abRutasTable');
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas?${qs}`);
      const arrow = (col) => (this.rutaState.sortBy === col ? (this.rutaState.sortDir === 'ASC' ? ' ▲' : ' ▼') : '');
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="id_ruta">ID${arrow('id_ruta')}</th>
              <th data-sort="nombre_ruta">Ruta${arrow('nombre_ruta')}</th>
              <th>Tipo 7A</th>
              <th data-sort="dificultad">Dificultad${arrow('dificultad')}</th>
              <th data-sort="duracion_est_min">Duración${arrow('duracion_est_min')}</th>
              <th>Inicio</th>
              <th>Detalle / Secuencia</th>
            </tr>
          </thead>
          <tbody>
            ${(res.data || []).map((r) => `
              <tr>
                <td>${r.id_ruta}</td>
                <td><strong>${r.nombre_ruta}</strong></td>
                <td>${r.tipo_ruta}</td>
                <td>${r.dificultad}</td>
                <td>${r.duracion_est_min} min</td>
                <td>${r.cod_estado_inicio} / ${r.nombre_mun_inicio}</td>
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
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async verSecuencia(id) {
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas/${id}/secuencia`);
      const pre = document.getElementById('abSecuenciaOut');
      pre.style.display = 'block';
      pre.textContent = `Secuencia XOR de Ruta #${id}:\n` + JSON.stringify(res.data, null, 2);
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async verCC04(id) {
    try {
      const res = await ApiClient.request(`/api/modulo-ab/rutas/${id}/paradas-cc04`);
      const pre = document.getElementById('abSecuenciaOut');
      pre.style.display = 'block';
      pre.textContent = `CC-04 Paradas Operativas sin Incidencias (Ruta #${id}):\n` + JSON.stringify(res.data, null, 2);
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async renderVias() {
    const ws = document.getElementById('abWorkspace');
    ws.innerHTML = `
      <div class="card">
        <h2>CRUD-04 (Gabriel): Red Vial, Modos Permitidos (Trigger RE-15) y Paradas</h2>
        <form id="abFormModoVia" class="grid-form">
          <input name="id_via" type="number" value="5" placeholder="ID Vía (ej. 5=Sendero)" required />
          <select name="modo_transporte">
            <option value="peatonal">peatonal</option>
            <option value="bicicleta">bicicleta</option>
            <option value="automovil">automovil</option>
            <option value="bus">bus (RE-15 rechaza en sendero/ciclovía)</option>
            <option value="metrobus">metrobus</option>
          </select>
          <button type="submit" class="btn-primary">Agregar Modo a Vía</button>
        </form>
        <div id="abViasTable"></div>
      </div>
      <div class="card">
        <h2>Paradas de Transporte Intermodal</h2>
        <div id="abParadasTable"></div>
      </div>
    `;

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

    await this.loadViasYParadas();
  },

  async loadViasYParadas() {
    try {
      const [vRes, pRes] = await Promise.all([
        ApiClient.request('/api/modulo-ab/vias'),
        ApiClient.request('/api/modulo-ab/paradas')
      ]);
      document.getElementById('abViasTable').innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Vía</th><th>Infraestructura</th><th>Condición</th><th>Vel. Máx</th><th>Modos Permitidos</th></tr></thead>
          <tbody>
            ${(vRes.data || []).map((v) => `
              <tr>
                <td>${v.id_via}</td><td>${v.nombre_via}</td><td>${v.tipo_infraestructura}</td>
                <td>${v.tipo_condicion}</td><td>${v.velocidad_max_kmh} km/h</td><td>${v.modos_permitidos}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
      document.getElementById('abParadasTable').innerHTML = `
        <table>
          <thead><tr><th>Código</th><th>Parada</th><th>Modalidad</th><th>Estado</th><th>PMR</th><th>Vía</th></tr></thead>
          <tbody>
            ${(pRes.data || []).map((p) => `
              <tr>
                <td>${p.cod_terminal}</td><td>${p.nombre_parada}</td><td>${p.modalidad}</td>
                <td>${p.estado_operativo}</td><td>${p.accesibilidad ? 'Sí' : 'No'}</td><td>${p.nombre_via}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { ApiClient.showAlert(err.message, true); }
  }
};
