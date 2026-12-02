/**
 * CAPA VISTA FRONTEND (MVC) — Módulos A y B
 * Responsable / Autor: Gabriel (INFO-02012 — UCAB)
 * Incluye paginado, ordenamiento dinámico por columna, búsqueda avanzada,
 * ejecución de SP sp_registrar_hito_con_horario y consulta RA 3D (CC-03).
 */
window.ModuloABView = {
  state: { page: 1, limit: 5, sortBy: 'id_hito', sortDir: 'ASC', q: '', cod_estado: '', estado_op: '' },

  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>Módulo A (Gabriel): Explorador de Hitos Patrimoniales — Paginado, Ordenamiento y Búsqueda</h2>
        <div class="toolbar">
          <input id="abSearchQ" type="text" placeholder="Buscar por nombre o descripción..." />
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
          </select>
          <button id="abBtnBuscar" class="btn-primary">Buscar</button>
        </div>
        <div id="abHitosTable"></div>
      </div>

      <div class="card">
        <h2>CRUD-01 (Gabriel): Registrar Hito vía Stored Procedure (sp_registrar_hito_con_horario)</h2>
        <form id="abFormHito" class="grid-form">
          <input name="nombre" placeholder="Nombre del hito (RE-01 único/parroquia)" required />
          <input name="latitud" type="number" step="0.000001" value="10.500000" placeholder="Latitud (0.6..12.5)" required />
          <input name="longitud" type="number" step="0.000001" value="-66.910000" placeholder="Longitud (-73.4..-59.8)" required />
          <input name="elevacion" type="number" step="0.01" value="900.00" placeholder="Elevación m" required />
          <select name="cod_estado"><option value="DC">DC - Distrito Capital</option><option value="MI">MI - Miranda</option></select>
          <input name="nombre_mun" value="Libertador" placeholder="Municipio" required />
          <input name="nombre_par" value="Catedral" placeholder="Parroquia" required />
          <select name="cod_cat"><option value="HIST">HIST</option><option value="ARQ">ARQ</option><option value="NAT">NAT</option></select>
          <button type="submit" class="btn-primary">Registrar Hito (SP)</button>
        </form>
      </div>

      <div class="card">
        <h2>Módulo A/B (Gabriel): Proyección RA 3D (CC-03) y Rutas Accesibles (CC-02)</h2>
        <div class="toolbar">
          <button id="abBtnCC03" class="btn-outline">Probar Proyección Euclidiana 3D (CC-03)</button>
          <button id="abBtnCC02" class="btn-outline">Recomendar Rutas PMR DC/Libertador (CC-02)</button>
        </div>
        <pre id="abQueryOutput" style="background:#f8fafc;padding:10px;border-radius:6px;overflow:auto;font-size:0.8rem;"></pre>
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
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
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

    document.getElementById('abBtnCC03').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-ab/ra/proyeccion-cc03?lat_u=10.511300&lon_u=-66.912200&alt_u=1.70');
        document.getElementById('abQueryOutput').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('abBtnCC02').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-ab/rutas/accesibles-cc02?cod_estado=DC&nombre_mun=Libertador&duracion_max=150');
        document.getElementById('abQueryOutput').textContent = JSON.stringify(res.data, null, 2);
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
              <th data-sort="cod_estado">Estado / Municipio${arrow('cod_estado')}</th>
              <th data-sort="elevacion">Elevación${arrow('elevacion')}</th>
              <th data-sort="estado_op">Estatus${arrow('estado_op')}</th>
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
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Mostrando página ${res.page} (${res.total} hitos en total)</span>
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
      wrap.innerHTML = `<p style="color:#b91c1c;">No se pudo consultar PostgreSQL: ${err.message}</p>`;
    }
  }
};
