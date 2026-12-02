/**
 * CAPA VISTA FRONTEND (MVC) — Módulo D: Experiencias, Incidencias, Prórrogas y Reseñas
 * Responsable / Autor: Marian Reverol (INFO-02012 — UCAB)
 */
window.ModuloDView = {
  state: { page: 1, limit: 6, sortBy: 'fecha_est_resolucion', sortDir: 'ASC', q: '', estado: '', severidad: '' },

  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>Módulo D (Marian Reverol): Monitor de Incidencias y Entidad Débil PRÓRROGA</h2>
        <div class="toolbar">
          <input id="dSearchQ" type="text" placeholder="Buscar por reporte o narrativa..." />
          <select id="dFilterEstado">
            <option value="">Todos los Estados</option>
            <option value="Reportada">Reportada</option>
            <option value="En Verificacion">En Verificacion</option>
            <option value="En Reparacion">En Reparacion</option>
            <option value="Cerrada">Cerrada</option>
          </select>
          <select id="dFilterSev">
            <option value="">Todas las Severidades</option>
            <option value="Critica">Critica</option>
            <option value="Alta">Alta</option>
            <option value="Media">Media</option>
            <option value="Baja">Baja</option>
          </select>
          <button id="dBtnBuscar" class="btn-primary">Filtrar</button>
        </div>
        <div id="dIncidenciasTable"></div>
      </div>

      <div class="card">
        <h2>CRUD-08 (Marian Reverol): Solicitar Prórroga Progresiva (sp_solicitar_prorroga_incidencia)</h2>
        <form id="dFormProrroga" class="grid-form">
          <input name="num_reporte" value="INC-2026-002" placeholder="N° Reporte (ej. INC-2026-002)" required />
          <input name="nueva_fecha_resol" type="date" value="2027-01-20" required />
          <input name="justificacion" placeholder="Justificación técnica de extensión" required />
          <button type="submit" class="btn-primary">Registrar Prórroga (SP)</button>
        </form>
      </div>

      <div class="card">
        <h2>CC-07 y CC-08 (Marian Reverol): Experiencias Vigentes y Reputación Verificada</h2>
        <div class="toolbar">
          <button id="dBtnCC07" class="btn-outline">Consultar Experiencias Vigentes (CC-07)</button>
          <button id="dBtnCC08" class="btn-outline">Consultar Reputación Antifraude (CC-08)</button>
        </div>
        <pre id="dQueryOutput" style="background:#f8fafc;padding:10px;border-radius:6px;overflow:auto;font-size:0.8rem;"></pre>
      </div>
    `;

    document.getElementById('dBtnBuscar').onclick = () => {
      this.state.page = 1;
      this.state.q = document.getElementById('dSearchQ').value;
      this.state.estado = document.getElementById('dFilterEstado').value;
      this.state.severidad = document.getElementById('dFilterSev').value;
      this.loadIncidencias();
    };

    document.getElementById('dFormProrroga').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(fd.num_reporte)}/prorrogas`, {
          method: 'POST',
          body: JSON.stringify(fd)
        });
        ApiClient.showAlert('Prórroga secuencial registrada y fecha estimada sincronizada.');
        this.loadIncidencias();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('dBtnCC07').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-d/experiencias-cc07');
        document.getElementById('dQueryOutput').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('dBtnCC08').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-d/evaluaciones-cc08');
        document.getElementById('dQueryOutput').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    await this.loadIncidencias();
  },

  async loadIncidencias() {
    const qs = new URLSearchParams(this.state).toString();
    const wrap = document.getElementById('dIncidenciasTable');
    try {
      const res = await ApiClient.request(`/api/modulo-d/incidencias?${qs}`);
      const rows = res.data || [];
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="num_reporte">N° Reporte</th>
              <th>Afectado (XOR)</th>
              <th data-sort="nivel_severidad">Severidad</th>
              <th data-sort="estado_incidencia">Estado</th>
              <th data-sort="fecha_est_resolucion">Resolución Est.</th>
              <th>Prórrogas</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((i) => `
              <tr>
                <td><strong>${i.num_reporte}</strong></td>
                <td>${i.tipo_afectado}: ${i.elemento_afectado}</td>
                <td>${i.nivel_severidad}</td>
                <td>${i.estado_incidencia}</td>
                <td>${String(i.fecha_est_resolucion).slice(0, 10)}</td>
                <td>${i.total_prorrogas}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          this.state.sortDir = (this.state.sortBy === col && this.state.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.state.sortBy = col;
          this.loadIncidencias();
        };
      });
    } catch (err) {
      wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`;
    }
  }
};
