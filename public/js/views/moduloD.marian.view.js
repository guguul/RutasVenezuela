/**
 * CAPA VISTA FRONTEND (MVC) — Módulo D: Experiencias, Incidencias, Prórrogas y Evaluaciones
 * Responsable / Autor: Marian Reverol (INFO-02012 — UCAB)
 * Cubre CRUD-07 (EXPERIENCIA_PROMOCIONAL clave compuesta {titulo_exp, fecha_activacion}),
 * CRUD-08 (Incidencias XOR + Prórrogas + Cierre Institucional) y CRUD-09 (Evaluaciones + CC-08).
 */
window.ModuloDView = {
  state: { page: 1, limit: 6, sortBy: 'fecha_est_resolucion', sortDir: 'ASC', q: '', estado: '', severidad: '' },

  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>CRUD-08 (Marian Reverol): Monitor de Incidencias XOR y Entidad Débil PRÓRROGA</h2>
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
        <pre id="dProrrogasOut" style="display:none;background:#f8fafc;padding:10px;border-radius:6px;margin-top:10px;font-size:0.8rem;"></pre>
      </div>

      <div class="card">
        <h2>Registrar Nueva Incidencia (XOR Vía vs. Hito RL-D01)</h2>
        <form id="dFormIncidencia" class="grid-form">
          <input name="num_reporte" placeholder="Código (ej. INC-2026-099)" required />
          <input name="fecha_est_resolucion" type="date" value="2026-12-28" required />
          <input name="narrativa" placeholder="Descripción de la anomalía" required />
          <select name="nivel_severidad"><option value="Alta">Alta</option><option value="Media">Media</option><option value="Baja">Baja</option><option value="Critica">Critica</option></select>
          <input name="id_usuario_reportante" type="number" value="1" placeholder="ID Reportante" required />
          <select id="dXorTipo">
            <option value="via">Afecta Vía (XOR)</option>
            <option value="hito">Afecta Hito (XOR)</option>
          </select>
          <input id="dXorValor" type="number" value="1" placeholder="ID Vía o Hito" required />
          <button type="submit" class="btn-primary">Reportar Incidencia</button>
        </form>
      </div>

      <div class="card">
        <h2>Solicitar Prórroga Progresiva (sp_solicitar_prorroga_incidencia — RL-D02)</h2>
        <form id="dFormProrroga" class="grid-form">
          <input name="num_reporte" value="INC-2026-002" placeholder="N° Reporte" required />
          <input name="nueva_fecha_resol" type="date" value="2027-01-20" required />
          <input name="justificacion" placeholder="Justificación técnica" required />
          <button type="submit" class="btn-primary">Registrar Prórroga (SP)</button>
        </form>
      </div>

      <div class="card">
        <h2>CRUD-07 (Marian Reverol): Experiencias Promocionales (Clave Compuesta {titulo_exp, fecha_activacion})</h2>
        <form id="dFormExp" class="grid-form">
          <input name="titulo_exp" placeholder="Título (Parte 1 PK)" required />
          <input name="fecha_activacion" type="date" value="2026-12-05" required />
          <input name="fecha_vencimiento" type="date" value="2027-02-28" required />
          <input name="codigo_promocional" placeholder="Código único (ej. EXP-CCS-99)" required />
          <input name="precio_consolidado_bs" type="number" step="0.01" value="600.00" required />
          <input name="porcentaje_descuento" type="number" step="0.01" value="15.00" required />
          <input name="cupo_maximo" type="number" value="20" required />
          <input name="id_usuario_comercio" type="number" value="7" placeholder="ID Comercio" required />
          <input name="id_ruta" type="number" value="1" placeholder="ID Ruta" required />
          <input name="descripcion" value="Paquete turístico promocional." required />
          <button type="submit" class="btn-primary">Crear Experiencia</button>
        </form>
        <div id="dExpTable"></div>
      </div>

      <div class="card">
        <h2>CRUD-09 / CC-08 (Marian Reverol): Evaluaciones Antifraude (RL-D04, RL-D05)</h2>
        <form id="dFormEval" class="grid-form">
          <input name="id_usuario_visitante" type="number" value="1" placeholder="ID Visitante" required />
          <input name="calificacion" type="number" min="1" max="5" value="5" placeholder="Estrellas (1..5)" required />
          <input name="seguridad_percibida" type="number" min="1" max="5" value="5" placeholder="Seguridad (1..5)" required />
          <select id="dEvalTipo"><option value="ruta">Evalúa Ruta</option><option value="hito">Evalúa Hito</option></select>
          <input id="dEvalIdObj" type="number" value="1" placeholder="ID Ruta o Hito" required />
          <input name="opinion" placeholder="Comentario" required />
          <select name="marca_verificada"><option value="true">Verificada (TRUE)</option><option value="false">No verificada</option></select>
          <button type="submit" class="btn-primary">Publicar Evaluación</button>
        </form>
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

    document.getElementById('dFormIncidencia').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      const xorTipo = document.getElementById('dXorTipo').value;
      const xorVal = document.getElementById('dXorValor').value;
      if (xorTipo === 'via') fd.id_via = xorVal; else fd.id_hito = xorVal;
      try {
        await ApiClient.request('/api/modulo-d/incidencias', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Incidencia reportada correctamente.');
        e.target.reset();
        this.loadIncidencias();
      } catch (err) { ApiClient.showAlert(err.message, true); }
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
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('dFormExp').onsubmit = async (e) => {
      e.preventDefault();
      try {
        await ApiClient.request('/api/modulo-d/experiencias', {
          method: 'POST',
          body: JSON.stringify(Object.fromEntries(new FormData(e.target).entries()))
        });
        ApiClient.showAlert('Experiencia promocional creada con clave compuesta {titulo_exp, fecha_activacion}.');
        e.target.reset();
        this.loadExperiencias();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('dFormEval').onsubmit = async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.marca_verificada = fd.marca_verificada === 'true';
      const tipo = document.getElementById('dEvalTipo').value;
      const idObj = document.getElementById('dEvalIdObj').value;
      if (tipo === 'ruta') fd.id_ruta = idObj; else fd.id_hito = idObj;
      try {
        await ApiClient.request('/api/modulo-d/evaluaciones', { method: 'POST', body: JSON.stringify(fd) });
        ApiClient.showAlert('Evaluación registrada correctamente.');
        e.target.reset();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('dBtnCC07').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-d/experiencias-cc07');
        document.getElementById('dQueryOutput').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('dBtnCC08').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-d/evaluaciones-cc08');
        document.getElementById('dQueryOutput').textContent = JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadIncidencias();
    await this.loadExperiencias();
  },

  async loadIncidencias() {
    const qs = new URLSearchParams(this.state).toString();
    const wrap = document.getElementById('dIncidenciasTable');
    try {
      const res = await ApiClient.request(`/api/modulo-d/incidencias?${qs}`);
      const rows = res.data || [];
      const arrow = (col) => (this.state.sortBy === col ? (this.state.sortDir === 'ASC' ? ' ▲' : ' ▼') : '');
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="num_reporte">N° Reporte${arrow('num_reporte')}</th>
              <th>Afectado (XOR)</th>
              <th data-sort="nivel_severidad">Severidad${arrow('nivel_severidad')}</th>
              <th data-sort="estado_incidencia">Estado${arrow('estado_incidencia')}</th>
              <th data-sort="fecha_est_resolucion">Resolución Est.${arrow('fecha_est_resolucion')}</th>
              <th>Prórrogas / Acción</th>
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
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloDView.verProrrogas('${i.num_reporte}')">Prórrogas (${i.total_prorrogas})</button>
                  ${i.estado_incidencia !== 'Cerrada'
                    ? `<button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloDView.cerrarIncidencia('${i.num_reporte}')">Cerrar (IPC)</button>`
                    : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${res.page} (${res.total} incidencias)</span>
          <div>
            <button id="dPrev" class="btn-outline" ${res.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button id="dNext" class="btn-outline" ${res.page * res.limit >= res.total ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          this.state.sortDir = (this.state.sortBy === col && this.state.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.state.sortBy = col;
          this.loadIncidencias();
        };
      });
      document.getElementById('dPrev').onclick = () => { if (this.state.page > 1) { this.state.page--; this.loadIncidencias(); } };
      document.getElementById('dNext').onclick = () => { if (res.page * res.limit < res.total) { this.state.page++; this.loadIncidencias(); } };
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async verProrrogas(num) {
    try {
      const res = await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(num)}/prorrogas`);
      const pre = document.getElementById('dProrrogasOut');
      pre.style.display = 'block';
      pre.textContent = `Historial de Prórrogas (${num}):\n` + JSON.stringify(res.data, null, 2);
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async cerrarIncidencia(num) {
    try {
      await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(num)}/cerrar`, {
        method: 'POST',
        body: JSON.stringify({ id_usuario_ente: 10 })
      });
      ApiClient.showAlert(`Incidencia "${num}" cerrada institucionalmente.`);
      this.loadIncidencias();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async loadExperiencias() {
    const wrap = document.getElementById('dExpTable');
    try {
      const res = await ApiClient.request('/api/modulo-d/experiencias');
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Título (PK1)</th><th>Activación (PK2)</th><th>Código</th><th>Ruta</th><th>Precio Bs</th><th>Desc.</th></tr></thead>
          <tbody>
            ${(res.data || []).map((e) => `
              <tr>
                <td><strong>${e.titulo_exp}</strong></td>
                <td>${String(e.fecha_activacion).slice(0, 10)}</td>
                <td>${e.codigo_promocional}</td>
                <td>${e.nombre_ruta}</td>
                <td>${e.precio_consolidado_bs}</td>
                <td>${e.porcentaje_descuento}%</td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  }
};
