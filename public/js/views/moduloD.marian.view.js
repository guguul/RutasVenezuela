// Vista frontend del Modulo D - Marian Reverol
// Maneja CRUD-07 (experiencias), CRUD-08 (incidencias y prorrogas) y CRUD-09 (evaluaciones)

window.ModuloDView = {
  state: {
    page: 1,
    limit: 6,
    sortBy: 'fecha_est_resolucion',
    sortDir: 'ASC',
    q: '',
    estado: '',
    severidad: ''
  },
  catalogs: { rutas: [], hitos: [], vias: [], comercios: [], instituciones: [] },

  esc(v) {
    return String(v ?? '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  },

  field(label, control, hint = '') {
    return `<div class="field"><label>${label}</label>${control}${hint ? `<small class="hint">${hint}</small>` : ''}</div>`;
  },

  async loadCatalogs() {
    try {
      const res = await ApiClient.request('/api/modulo-d/catalogos');
      this.catalogs = res.data || this.catalogs;
    } catch {
      this.catalogs = { rutas: [], hitos: [], vias: [], comercios: [], instituciones: [] };
    }
  },

  async mount(contenedor) {
    await this.loadCatalogs();

    const rutasOpts = (this.catalogs.rutas || []).map(
      (r) => `<option value="${r.id_ruta}">#${r.id_ruta} ${this.esc(r.nombre_ruta)} (${this.esc(r.tipo_ruta)})</option>`
    ).join('') || '<option value="1">#1 Circuito Libertador Accesible</option>';

    const hitosOpts = (this.catalogs.hitos || []).map(
      (h) => `<option value="${h.id_hito}">#${h.id_hito} ${this.esc(h.nombre)} (${this.esc(h.estado_op)})</option>`
    ).join('') || '<option value="1">#1 Panteón Nacional</option>';

    const viasOpts = (this.catalogs.vias || []).map(
      (v) => `<option value="${v.id_via}">#${v.id_via} ${this.esc(v.nombre_via)} (${this.esc(v.tipo_condicion)})</option>`
    ).join('') || '<option value="1">#1 Avenida Panteón</option>';

    const comOpts = (this.catalogs.comercios || []).map(
      (c) => `<option value="${c.id_usuario}">#${c.id_usuario} ${this.esc(c.razon_social)}</option>`
    ).join('') || '<option value="7">#7 Chocolatería Cacao del Centro</option>';

    const instOpts = (this.catalogs.instituciones || []).map(
      (i) => `<option value="${i.id_usuario}">#${i.id_usuario} ${this.esc(i.denominacion_oficial)}</option>`
    ).join('') || '<option value="10">#10 Instituto del Patrimonio Cultural (IPC)</option>';

    contenedor.innerHTML = `
      <div class="card">
        <h2>CRUD-08 (Marian Reverol): Monitor de Incidencias XOR y Entidad Débil PRÓRROGA</h2>
        <div class="toolbar">
          ${this.field('Buscar por reporte o narrativa', `<input id="dSearchQ" type="text" placeholder="Ej. INC-2026 o luminarias" value="${this.esc(this.state.q)}" />`)}
          ${this.field('Filtrar por Estado', `
            <select id="dFilterEstado">
              <option value="">Todos los Estados</option>
              <option value="Reportada">Reportada</option>
              <option value="En Verificacion">En Verificacion</option>
              <option value="En Reparacion">En Reparacion</option>
              <option value="Cerrada">Cerrada</option>
            </select>`)}
          ${this.field('Filtrar por Severidad', `
            <select id="dFilterSev">
              <option value="">Todas las Severidades</option>
              <option value="Critica">Critica</option>
              <option value="Alta">Alta</option>
              <option value="Media">Media</option>
              <option value="Baja">Baja</option>
            </select>`)}
          <div class="field-actions"><button id="dBtnBuscar" class="btn-primary">Filtrar</button></div>
        </div>
        <div id="dIncidenciasTable"></div>
        <div id="dProrrogasOut" style="margin-top:12px;"></div>
      </div>

      <div class="card">
        <h2>Registrar Nueva Incidencia (XOR Vía vs. Hito RL-D01)</h2>
        <form id="dFormIncidencia" class="grid-form">
          ${this.field('Código de Reporte Único', '<input name="num_reporte" placeholder="Ej. INC-2026-099" required />')}
          ${this.field('Fecha Estimada Resolución (≥ Hoy)', '<input name="fecha_est_resolucion" type="date" value="2026-12-28" required />')}
          ${this.field('Descripción de la Anomalía', '<input name="narrativa" placeholder="Detalle físico o de seguridad" required />')}
          ${this.field('Nivel de Severidad', `
            <select name="nivel_severidad">
              <option value="Alta">Alta</option><option value="Media">Media</option>
              <option value="Baja">Baja</option><option value="Critica">Critica</option>
            </select>`)}
          ${this.field('ID Usuario Reportante (Visitante/Guía/Ente)', '<input name="id_usuario_reportante" type="number" min="1" value="1" required />')}
          ${this.field('Elemento Afectado (XOR RL-D01)', `
            <select id="dXorTipo">
              <option value="via">Afecta Vía (XOR)</option>
              <option value="hito">Afecta Hito (XOR)</option>
            </select>`)}
          ${this.field('Vía Afectada (si XOR = Vía)', `<select id="dXorViaSel">${viasOpts}</select>`)}
          ${this.field('Hito Afectado (si XOR = Hito)', `<select id="dXorHitoSel">${hitosOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Reportar Incidencia</button></div>
        </form>
      </div>

      <div class="card">
        <h2>Solicitar Prórroga Progresiva (sp_solicitar_prorroga_incidencia — RL-D02)</h2>
        <form id="dFormProrroga" class="grid-form">
          ${this.field('Número de Reporte', '<input name="num_reporte" value="INC-2026-002" placeholder="Ej. INC-2026-002" required />')}
          ${this.field('Nueva Fecha Resolución (strictamente > actual)', '<input name="nueva_fecha_resol" type="date" value="2027-01-20" required />')}
          ${this.field('Justificación Técnica de la Prórroga', '<input name="justificacion" placeholder="Motivo técnico de extensión" required />')}
          ${this.field('Ente que Cierra (para acción "Cerrar")', `<select id="dEnteCierre">${instOpts}</select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Registrar Prórroga (SP)</button></div>
        </form>
      </div>

      <div class="card">
        <h2>CRUD-07 (Marian Reverol): Experiencias Promocionales (Clave Compuesta {titulo_exp, fecha_activacion})</h2>
        <form id="dFormExp" class="grid-form">
          ${this.field('Título de Experiencia (Parte 1 PK)', '<input name="titulo_exp" placeholder="Ej. Paseo Dorado Ávila" required />')}
          ${this.field('Fecha de Activación (Parte 2 PK)', '<input name="fecha_activacion" type="date" value="2026-12-06" required />')}
          ${this.field('Fecha de Vencimiento (> activación)', '<input name="fecha_vencimiento" type="date" value="2027-02-28" required />')}
          ${this.field('Código Promocional Único', '<input name="codigo_promocional" placeholder="Ej. EXP-CCS-99" required />')}
          ${this.field('Precio Consolidado (Bs)', '<input name="precio_consolidado_bs" type="number" step="0.01" min="0.01" value="600.00" required />')}
          ${this.field('Porcentaje de Descuento (%)', '<input name="porcentaje_descuento" type="number" step="0.01" min="1" max="90" value="15.00" required />')}
          ${this.field('Cupo Máximo de Participantes', '<input name="cupo_maximo" type="number" min="1" value="20" required />')}
          ${this.field('Comercio Aliado Promotor', `<select name="id_usuario_comercio" required>${comOpts}</select>`)}
          ${this.field('Ruta Asociada', `<select name="id_ruta" required>${rutasOpts}</select>`)}
          ${this.field('Descripción del Paquete', '<input name="descripcion" value="Paquete turístico promocional." required />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Crear Experiencia</button></div>
        </form>
        <div id="dExpTable"></div>
        <div class="toolbar" style="margin-top:12px;">
          <button id="dBtnCC07" class="btn-outline">Consultar Experiencias Vigentes con Descuento (CC-07)</button>
        </div>
        <div id="dCC07Out"></div>
      </div>

      <div class="card">
        <h2>CRUD-09 / CC-08 (Marian Reverol): Evaluaciones Antifraude (RL-D04, RL-D05)</h2>
        <form id="dFormEval" class="grid-form">
          ${this.field('ID Visitante Evaluador', '<input name="id_usuario_visitante" type="number" min="1" value="1" required />')}
          ${this.field('Calificación Estrellas (1..5)', '<input name="calificacion" type="number" min="1" max="5" value="5" required />')}
          ${this.field('Seguridad Percibida (1..5)', '<input name="seguridad_percibida" type="number" min="1" max="5" value="5" required />')}
          ${this.field('Destino Evaluado (XOR)', `
            <select id="dEvalTipo">
              <option value="ruta">Evalúa Ruta</option>
              <option value="hito">Evalúa Hito</option>
            </select>`)}
          ${this.field('Ruta (si Evalúa Ruta)', `<select id="dEvalRutaSel">${rutasOpts}</select>`)}
          ${this.field('Hito (si Evalúa Hito)', `<select id="dEvalHitoSel">${hitosOpts}</select>`)}
          ${this.field('Opinión / Reseña', '<input name="opinion" placeholder="Experiencia en el destino" required />')}
          ${this.field('Marca Verificada Antifraude (RL-D05)', `
            <select name="marca_verificada">
              <option value="true">Verificada (TRUE — exige Credencial)</option>
              <option value="false">No verificada (FALSE)</option>
            </select>`)}
          <div class="field-actions"><button type="submit" class="btn-primary">Publicar Evaluación</button></div>
        </form>

        <div id="dEvalTable" style="margin-bottom:14px;"></div>

        <div class="toolbar">
          <button id="dBtnCC08" class="btn-outline">Ranking de Reputación Antifraude (CC-08)</button>
          ${this.field('Tipo (Función Reputación)', '<select id="dRepTipo"><option value="RUTA">RUTA</option><option value="HITO">HITO</option></select>')}
          ${this.field('ID Destino', '<input id="dRepId" type="number" min="1" value="1" />')}
          <div class="field-actions"><button id="dBtnFnRep" class="btn-outline">Consultar fn_resumen_reputacion_destino</button></div>
        </div>
        <div id="dQueryOutput"></div>
      </div>
    `;

    document.getElementById('dFilterEstado').value = this.state.estado;
    document.getElementById('dFilterSev').value = this.state.severidad;

    document.getElementById('dBtnBuscar').onclick = () => {
      this.state.page = 1;
      this.state.q = document.getElementById('dSearchQ').value;
      this.state.estado = document.getElementById('dFilterEstado').value;
      this.state.severidad = document.getElementById('dFilterSev').value;
      this.loadIncidencias();
    };

    document.getElementById('dFormIncidencia').onsubmit = async (ev) => {
      ev.preventDefault();
      const datosForm = Object.fromEntries(new FormData(ev.target).entries());
      const tipoAfectado = document.getElementById('dXorTipo').value;
      if (tipoAfectado === 'via') {
        datosForm.id_via = document.getElementById('dXorViaSel').value;
      } else {
        datosForm.id_hito = document.getElementById('dXorHitoSel').value;
      }
      try {
        await ApiClient.request('/api/modulo-d/incidencias', {
          method: 'POST',
          body: JSON.stringify(datosForm)
        });
        ApiClient.showAlert('Incidencia reportada correctamente.');
        ev.target.reset();
        this.loadIncidencias();
      } catch (error) { ApiClient.showAlert(error.message, true); }
    };

    document.getElementById('dFormProrroga').onsubmit = async (ev) => {
      ev.preventDefault();
      const datosForm = Object.fromEntries(new FormData(ev.target).entries());
      try {
        await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(datosForm.num_reporte)}/prorrogas`, {
          method: 'POST',
          body: JSON.stringify(datosForm)
        });
        ApiClient.showAlert('Prórroga secuencial registrada y fecha estimada sincronizada.');
        this.loadIncidencias();
        this.verProrrogas(datosForm.num_reporte);
      } catch (error) { ApiClient.showAlert(error.message, true); }
    };

    document.getElementById('dFormExp').onsubmit = async (ev) => {
      ev.preventDefault();
      const datosForm = Object.fromEntries(new FormData(ev.target).entries());
      try {
        await ApiClient.request('/api/modulo-d/experiencias', {
          method: 'POST',
          body: JSON.stringify(datosForm)
        });
        ApiClient.showAlert('Experiencia promocional creada con clave compuesta {titulo_exp, fecha_activacion}.');
        ev.target.reset();
        this.loadExperiencias();
      } catch (error) { ApiClient.showAlert(error.message, true); }
    };

    document.getElementById('dFormEval').onsubmit = async (ev) => {
      ev.preventDefault();
      const datosForm = Object.fromEntries(new FormData(ev.target).entries());
      datosForm.marca_verificada = datosForm.marca_verificada === 'true';
      const tipoDestino = document.getElementById('dEvalTipo').value;
      if (tipoDestino === 'ruta') {
        datosForm.id_ruta = document.getElementById('dEvalRutaSel').value;
      } else {
        datosForm.id_hito = document.getElementById('dEvalHitoSel').value;
      }
      try {
        await ApiClient.request('/api/modulo-d/evaluaciones', {
          method: 'POST',
          body: JSON.stringify(datosForm)
        });
        ApiClient.showAlert('Evaluación registrada correctamente.');
        ev.target.reset();
        this.loadEvaluaciones();
      } catch (error) { ApiClient.showAlert(error.message, true); }
    };

    document.getElementById('dBtnCC07').onclick = async () => {
      const wrap = document.getElementById('dCC07Out');
      try {
        const res = await ApiClient.request('/api/modulo-d/experiencias-cc07');
        const rows = res.data || [];
        wrap.innerHTML = rows.length
          ? `<h3>CC-07 Servicios Elegibles en Experiencias Vigentes</h3>
             <table><thead><tr><th>Código Promo</th><th>Experiencia</th><th>Comercio</th><th>Servicio</th><th>Precio Ref. (Bs)</th><th>Desc.</th><th>Precio Final Pase (Bs)</th></tr></thead><tbody>
             ${rows.map((r) => `<tr><td><code>${this.esc(r.codigo_promocional)}</code></td><td>${this.esc(r.titulo_exp)}</td><td>${this.esc(r.razon_social)}</td><td>${this.esc(r.nombre_servicio)}</td><td>${r.precio_referencial_bs}</td><td>${r.descuento_pct_con_pase}%</td><td><strong>${r.precio_final_pase_bs}</strong></td></tr>`).join('')}
             </tbody></table>`
          : '<p style="color:var(--muted);">No hay experiencias vigentes con servicios asociados.</p>';
      } catch (error) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`; }
    };

    document.getElementById('dBtnCC08').onclick = async () => {
      const wrap = document.getElementById('dQueryOutput');
      try {
        const res = await ApiClient.request('/api/modulo-d/evaluaciones-cc08');
        const rows = res.data || [];
        wrap.innerHTML = rows.length
          ? `<h3>CC-08 Ranking de Reputación Verificada (marca_verificada = TRUE)</h3>
             <table><thead><tr><th>Destino Evaluado</th><th>Reseñas Verificadas</th><th>Promedio Estrellas</th><th>Promedio Seguridad</th></tr></thead><tbody>
             ${rows.map((r) => `<tr><td><strong>${this.esc(r.destino_evaluado)}</strong></td><td>${r.total_resenas_verificadas}</td><td>${r.promedio_estrellas} ★</td><td>${r.promedio_seguridad} ★</td></tr>`).join('')}
             </tbody></table>`
          : '<p style="color:var(--muted);">Sin evaluaciones verificadas.</p>';
      } catch (error) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`; }
    };

    document.getElementById('dBtnFnRep').onclick = async () => {
      const wrap = document.getElementById('dQueryOutput');
      const tipo = document.getElementById('dRepTipo').value;
      const id = document.getElementById('dRepId').value;
      try {
        const res = await ApiClient.request(`/api/modulo-d/reputacion/${tipo}/${id}`);
        const r = res.data;
        wrap.innerHTML = r
          ? `<table><thead><tr><th>Tipo</th><th>ID Destino</th><th>Total Verificadas</th><th>Promedio Estrellas</th><th>Promedio Seguridad</th></tr></thead>
             <tbody><tr><td>${this.esc(r.tipo_objeto)}</td><td>#${r.id_objeto}</td><td>${r.total_verificadas}</td><td>${r.promedio_estrellas} ★</td><td>${r.promedio_seguridad} ★</td></tr></tbody></table>`
          : '<p>Sin datos.</p>';
      } catch (error) { wrap.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`; }
    };

    await this.loadIncidencias();
    await this.loadExperiencias();
    await this.loadEvaluaciones();
  },

  async loadIncidencias() {
    const parametros = new URLSearchParams(this.state).toString();
    const contenedorTabla = document.getElementById('dIncidenciasTable');
    if (!contenedorTabla) return;

    try {
      const respuesta = await ApiClient.request(`/api/modulo-d/incidencias?${parametros}`);
      const lista = respuesta.data || [];
      const flechaOrden = (col) => (this.state.sortBy === col ? (this.state.sortDir === 'ASC' ? ' ▲' : ' ▼') : '');

      contenedorTabla.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="num_reporte">N° Reporte${flechaOrden('num_reporte')}</th>
              <th>Afectado (XOR)</th>
              <th>Reportante</th>
              <th data-sort="nivel_severidad">Severidad${flechaOrden('nivel_severidad')}</th>
              <th data-sort="estado_incidencia">Estado${flechaOrden('estado_incidencia')}</th>
              <th data-sort="fecha_est_resolucion">Resolución Est.${flechaOrden('fecha_est_resolucion')}</th>
              <th>Prórrogas / Acción</th>
            </tr>
          </thead>
          <tbody>
            ${lista.map((inc) => `
              <tr>
                <td><strong>${this.esc(inc.num_reporte)}</strong></td>
                <td>${this.esc(inc.tipo_afectado)}: ${this.esc(inc.elemento_afectado)}<br><small>${this.esc(inc.narrativa)}</small></td>
                <td>${this.esc(inc.rol_reportante)}<br><small>${this.esc(inc.email_reportante)}</small></td>
                <td>${this.esc(inc.nivel_severidad)}</td>
                <td>${this.esc(inc.estado_incidencia)}</td>
                <td>${String(inc.fecha_est_resolucion).slice(0, 10)}</td>
                <td>
                  <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloDView.verProrrogas('${this.esc(inc.num_reporte)}')">Prórrogas (${inc.total_prorrogas ?? 'RBAC'})</button>
                  ${inc.estado_incidencia !== 'Cerrada'
                    ? `<button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloDView.cerrarIncidencia('${this.esc(inc.num_reporte)}')">Cerrar (IPC)</button>`
                    : ''}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${respuesta.page} (${respuesta.total} incidencias)</span>
          <div>
            <button id="dPrev" class="btn-outline" ${respuesta.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button id="dNext" class="btn-outline" ${respuesta.page * respuesta.limit >= respuesta.total ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;

      contenedorTabla.querySelectorAll('th[data-sort]').forEach((cabecera) => {
        cabecera.onclick = () => {
          const columna = cabecera.dataset.sort;
          this.state.sortDir = (this.state.sortBy === columna && this.state.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.state.sortBy = columna;
          this.loadIncidencias();
        };
      });
      document.getElementById('dPrev').onclick = () => { if (this.state.page > 1) { this.state.page--; this.loadIncidencias(); } };
      document.getElementById('dNext').onclick = () => { if (respuesta.page * respuesta.limit < respuesta.total) { this.state.page++; this.loadIncidencias(); } };
    } catch (error) {
      contenedorTabla.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`;
    }
  },

  async verProrrogas(num) {
    const caja = document.getElementById('dProrrogasOut');
    try {
      const respuesta = await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(num)}/prorrogas`);
      const rows = respuesta.data || [];
      caja.innerHTML = rows.length
        ? `<h3>Historial de Prórrogas (Entidad Débil PRÓRROGA — ${this.esc(num)})</h3>
           <table><thead><tr><th>N° Prórroga</th><th>Fecha Solicitud</th><th>Nueva Fecha Resolución</th><th>Justificación Técnica</th></tr></thead><tbody>
           ${rows.map((p) => `<tr><td><strong>#${p.num_prorroga}</strong></td><td>${String(p.fecha_solicitud).slice(0, 10)}</td><td>${String(p.nueva_fecha_resol).slice(0, 10)}</td><td>${this.esc(p.justificacion)}</td></tr>`).join('')}
           </tbody></table>`
        : `<p style="color:var(--muted);">La incidencia ${this.esc(num)} no posee prórrogas registradas.</p>`;
    } catch (error) {
      caja.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`;
    }
  },

  async cerrarIncidencia(num) {
    const ente = document.getElementById('dEnteCierre')?.value || 10;
    try {
      await ApiClient.request(`/api/modulo-d/incidencias/${encodeURIComponent(num)}/cerrar`, {
        method: 'POST',
        body: JSON.stringify({ id_usuario_ente: ente })
      });
      ApiClient.showAlert(`Incidencia "${num}" cerrada institucionalmente.`);
      this.loadIncidencias();
    } catch (error) {
      ApiClient.showAlert(error.message, true);
    }
  },

  async loadExperiencias() {
    const tablaExp = document.getElementById('dExpTable');
    if (!tablaExp) return;
    try {
      const respuesta = await ApiClient.request('/api/modulo-d/experiencias');
      tablaExp.innerHTML = `
        <table>
          <thead>
            <tr>
              <th>Título (PK1)</th>
              <th>Activación (PK2)</th>
              <th>Código</th>
              <th>Comercio</th>
              <th>Ruta</th>
              <th>Precio Bs</th>
              <th>Desc.</th>
              <th>Acción</th>
            </tr>
          </thead>
          <tbody>
            ${(respuesta.data || []).map((exp) => `
              <tr>
                <td><strong>${this.esc(exp.titulo_exp)}</strong></td>
                <td>${String(exp.fecha_activacion).slice(0, 10)}</td>
                <td><code>${this.esc(exp.codigo_promocional)}</code></td>
                <td>${this.esc(exp.razon_social)}</td>
                <td>${this.esc(exp.nombre_ruta)}</td>
                <td>${exp.precio_consolidado_bs}</td>
                <td>${exp.porcentaje_descuento}%</td>
                <td>
                  <button class="btn-danger" style="padding:3px 7px;font-size:0.74rem;" data-del-tit="${this.esc(exp.titulo_exp)}" data-del-fec="${String(exp.fecha_activacion).slice(0, 10)}">Eliminar (PK)</button>
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
      tablaExp.querySelectorAll('[data-del-tit]').forEach((btn) => {
        btn.onclick = () => this.eliminarExperiencia(btn.dataset.delTit, btn.dataset.delFec);
      });
    } catch (error) {
      tablaExp.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`;
    }
  },

  async eliminarExperiencia(titulo_exp, fecha_activacion) {
    try {
      await ApiClient.request('/api/modulo-d/experiencias', {
        method: 'DELETE',
        body: JSON.stringify({ titulo_exp, fecha_activacion })
      });
      ApiClient.showAlert(`Experiencia "${titulo_exp}" (${fecha_activacion}) eliminada.`);
      this.loadExperiencias();
    } catch (error) {
      ApiClient.showAlert(error.message, true);
    }
  },

  async loadEvaluaciones() {
    const wrap = document.getElementById('dEvalTable');
    if (!wrap) return;
    try {
      const res = await ApiClient.request('/api/modulo-d/evaluaciones');
      const rows = res.data || [];
      wrap.innerHTML = `
        <table>
          <thead><tr><th>Reseña #</th><th>Destino Evaluado</th><th>Visitante</th><th>Estrellas</th><th>Seguridad</th><th>Antifraude</th><th>Fecha</th><th>Opinión</th></tr></thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>#${r.codigo_resena}</td>
                <td><strong>${this.esc(r.destino)}</strong></td>
                <td>${this.esc(r.visitante)}</td>
                <td>${r.calificacion} ★</td>
                <td>${r.seguridad_percibida} ★</td>
                <td><span class="badge-op ${r.marca_verificada ? 'ok' : 'warn'}">${r.marca_verificada ? 'Verificada' : 'Sin pase'}</span></td>
                <td>${String(r.fecha_emision).slice(0, 10)}</td>
                <td>${this.esc(r.opinion || '-')}</td>
              </tr>`).join('')}
          </tbody>
        </table>`;
    } catch (error) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(error.message)}</p>`;
    }
  }
};
