/**
 * CAPA VISTA FRONTEND (MVC) — Módulo C: Actores 7A y Credenciales
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 */
window.ModuloCView = {
  state: { page: 1, limit: 6, sortBy: 'id_usuario', sortDir: 'ASC', q: '', tipo_usuario: '' },

  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>Módulo C (Javier Bonilla): Padrón Unificado de Actores (Opción 7A Navathe)</h2>
        <div class="toolbar">
          <input id="cSearchQ" type="text" placeholder="Buscar por correo, nombre, RTN o razón social..." />
          <select id="cFilterTipo">
            <option value="">Todos los Roles 7A</option>
            <option value="Visitante">Visitante</option>
            <option value="Guia">Guía / Baquiano</option>
            <option value="Comercio">Comercio Aliado</option>
            <option value="Institucion">Institución Pública</option>
          </select>
          <button id="cBtnBuscar" class="btn-primary">Filtrar</button>
          <button id="cBtnGuias" class="btn-outline">Directorio Ranking Guías (CC-05)</button>
        </div>
        <div id="cUsuariosTable"></div>
      </div>

      <div class="card">
        <h2>CRUD-05 (Javier Bonilla): Alta Atómica de Visitante (sp_registrar_visitante)</h2>
        <form id="cFormVisitante" class="grid-form">
          <input name="email" type="email" placeholder="Correo único" required />
          <input name="telefono" placeholder="Teléfono (+58-...)" />
          <input name="cedula_pasaporte" placeholder="Cédula o Pasaporte (único)" required />
          <input name="nombre_completo" placeholder="Nombre completo" required />
          <input name="pais_origen" value="Venezuela" required />
          <input name="idioma_principal" value="Español" required />
          <button type="submit" class="btn-primary">Registrar Visitante 7A (SP)</button>
        </form>
      </div>

      <div class="card">
        <h2>CRUD-06 / CC-06 (Javier Bonilla): Emisión Única de Credencial (RL-C01)</h2>
        <form id="cFormCredencial" class="grid-form">
          <input name="id_usuario" type="number" value="1" placeholder="ID Usuario" required />
          <input name="token_hash_sha256" placeholder="Hash SHA-256 (64 hex)" required />
          <button type="submit" class="btn-primary">Emitir Nueva Credencial (sp_emitir_credencial)</button>
        </form>
        <div id="cCredencialesTable"></div>
      </div>
    `;

    document.getElementById('cBtnBuscar').onclick = () => {
      this.state.page = 1;
      this.state.q = document.getElementById('cSearchQ').value;
      this.state.tipo_usuario = document.getElementById('cFilterTipo').value;
      this.loadUsuarios();
    };

    document.getElementById('cBtnGuias').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-c/guias/directorio-cc05');
        ApiClient.showAlert(`CC-05 ejecutada: ${res.data.length} guías rankeados.`);
        console.table(res.data);
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('cFormVisitante').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-c/visitantes', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Visitante creado atómicamente en USUARIO + VISITANTE.');
        e.target.reset();
        this.loadUsuarios();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    document.getElementById('cFormCredencial').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-c/credenciales/emitir', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Credencial emitida (previa revocada automáticamente por sp_emitir_credencial).');
        this.loadCredenciales();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };

    await this.loadUsuarios();
    await this.loadCredenciales();
  },

  async loadUsuarios() {
    const qs = new URLSearchParams(this.state).toString();
    const wrap = document.getElementById('cUsuariosTable');
    try {
      const res = await ApiClient.request(`/api/modulo-c/usuarios?${qs}`);
      const rows = res.data || [];
      wrap.innerHTML = `
        <table>
          <thead>
            <tr>
              <th data-sort="id_usuario">ID</th>
              <th data-sort="email">Email</th>
              <th data-sort="tipo_usuario">Subtipo 7A</th>
              <th>Detalle de Perfil</th>
              <th data-sort="fecha_registro">Registro</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((u) => `
              <tr>
                <td>${u.id_usuario}</td>
                <td>${u.email}</td>
                <td><strong>${u.tipo_usuario}</strong></td>
                <td>${u.perfil_resumen || '-'}</td>
                <td>${String(u.fecha_registro).slice(0, 10)}</td>
              </tr>`).join('')}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${res.page} (${res.total} actores)</span>
          <div>
            <button id="cPrev" class="btn-outline" ${res.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button id="cNext" class="btn-outline" ${res.page * res.limit >= res.total ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          this.state.sortDir = (this.state.sortBy === col && this.state.sortDir === 'ASC') ? 'DESC' : 'ASC';
          this.state.sortBy = col;
          this.loadUsuarios();
        };
      });
      document.getElementById('cPrev').onclick = () => { if (this.state.page > 1) { this.state.page--; this.loadUsuarios(); } };
      document.getElementById('cNext').onclick = () => { if (res.page * res.limit < res.total) { this.state.page++; this.loadUsuarios(); } };
    } catch (err) {
      wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`;
    }
  },

  async loadCredenciales() {
    const wrap = document.getElementById('cCredencialesTable');
    try {
      const res = await ApiClient.request('/api/modulo-c/credenciales');
      wrap.innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Usuario</th><th>Tipo</th><th>Estado</th><th>Expira</th></tr></thead>
          <tbody>
            ${(res.data || []).map((c) => `
              <tr>
                <td>${c.id_credencial}</td>
                <td>${c.email}</td>
                <td>${c.tipo_usuario}</td>
                <td><strong>${c.estado_credencial}</strong></td>
                <td>${String(c.fecha_expiracion).slice(0, 16).replace('T', ' ')}</td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`;
    }
  }
};
