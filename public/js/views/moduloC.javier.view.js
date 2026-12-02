/**
 * CAPA VISTA FRONTEND (MVC) — Módulo C: Actores 7A, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 * Cubre CRUD-05 (las 4 subclases 7A + CC-05), CRUD-06 (Credenciales + CC-06)
 * y CRUD de SERVICIO_COMERCIAL.
 */
window.ModuloCView = {
  state: { page: 1, limit: 6, sortBy: 'id_usuario', sortDir: 'ASC', q: '', tipo_usuario: '' },

  async mount(container) {
    container.innerHTML = `
      <div class="card">
        <h2>CRUD-05 (Javier Bonilla): Padrón Unificado de Actores (Opción 7A Navathe)</h2>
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
        <pre id="cCC05Out" style="display:none;background:#f8fafc;padding:10px;border-radius:6px;margin-top:10px;font-size:0.8rem;"></pre>
      </div>

      <div class="card">
        <h2>Alta Atómica de Subclases 7A (sp_registrar_visitante / guia / comercio / institucion)</h2>
        <div class="toolbar">
          <select id="cSubclaseSel">
            <option value="Visitante">Visitante (sp_registrar_visitante)</option>
            <option value="Guia">Guía / Baquiano (sp_registrar_guia)</option>
            <option value="Comercio">Comercio Aliado (sp_registrar_comercio)</option>
            <option value="Institucion">Institución Pública (sp_registrar_institucion)</option>
          </select>
        </div>
        <form id="cFormActor" class="grid-form"></form>
      </div>

      <div class="card">
        <h2>CRUD-06 / CC-06 (Javier Bonilla): Credenciales SHA-256 (Índice Parcial RL-C01)</h2>
        <form id="cFormCredencial" class="grid-form">
          <input name="id_usuario" type="number" value="1" placeholder="ID Usuario" required />
          <input name="token_hash_sha256" placeholder="Hash SHA-256 (64 hex)" required />
          <button type="submit" class="btn-primary">Emitir Credencial (sp_emitir_credencial)</button>
        </form>
        <div class="toolbar">
          <input id="cTokenCheck" type="text" placeholder="Pegar token SHA-256 para validar CC-06..." style="min-width:340px;" />
          <button id="cBtnCheckToken" class="btn-outline">Validar Token (CC-06)</button>
        </div>
        <pre id="cTokenOut" style="display:none;background:#f8fafc;padding:10px;border-radius:6px;margin-bottom:10px;font-size:0.8rem;"></pre>
        <div id="cCredencialesTable"></div>
      </div>

      <div class="card">
        <h2>Catálogo de Servicios Comerciales (SERVICIO_COMERCIAL)</h2>
        <form id="cFormServicio" class="grid-form">
          <input name="id_usuario_comercio" type="number" value="7" placeholder="ID Comercio Aliado" required />
          <input name="nombre_servicio" placeholder="Nombre del servicio" required />
          <input name="descripcion" placeholder="Descripción" />
          <input name="precio_referencial_bs" type="number" step="0.01" value="250.00" placeholder="Precio Bs" required />
          <input name="descuento_pct_con_pase" type="number" step="0.01" value="10.00" placeholder="% Descuento Pase" required />
          <button type="submit" class="btn-primary">Agregar Servicio</button>
        </form>
        <div id="cServiciosTable"></div>
      </div>
    `;

    this.renderActorForm('Visitante');
    document.getElementById('cSubclaseSel').onchange = (e) => this.renderActorForm(e.target.value);

    document.getElementById('cBtnBuscar').onclick = () => {
      this.state.page = 1;
      this.state.q = document.getElementById('cSearchQ').value;
      this.state.tipo_usuario = document.getElementById('cFilterTipo').value;
      this.loadUsuarios();
    };

    document.getElementById('cBtnGuias').onclick = async () => {
      try {
        const res = await ApiClient.request('/api/modulo-c/guias/directorio-cc05');
        const pre = document.getElementById('cCC05Out');
        pre.style.display = 'block';
        pre.textContent = 'CC-05 Ranking de Guías:\n' + JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('cFormCredencial').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-c/credenciales/emitir', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Credencial emitida (previa revocada automáticamente por sp_emitir_credencial).');
        this.loadCredenciales();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('cBtnCheckToken').onclick = async () => {
      const tok = document.getElementById('cTokenCheck').value.trim();
      if (!tok) return;
      try {
        const res = await ApiClient.request(`/api/modulo-c/credenciales/verificar-cc06/${encodeURIComponent(tok)}`);
        const pre = document.getElementById('cTokenOut');
        pre.style.display = 'block';
        pre.textContent = 'CC-06 Validación Criptográfica:\n' + JSON.stringify(res.data, null, 2);
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    document.getElementById('cFormServicio').onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request('/api/modulo-c/servicios', { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert('Servicio comercial agregado.');
        e.target.reset();
        this.loadServicios();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };

    await this.loadUsuarios();
    await this.loadCredenciales();
    await this.loadServicios();
  },

  renderActorForm(tipo) {
    const form = document.getElementById('cFormActor');
    const common = `
      <input name="email" type="email" placeholder="Correo único" required />
      <input name="telefono" placeholder="Teléfono (+58-...)" />
    `;
    const specifics = {
      Visitante: `
        <input name="cedula_pasaporte" placeholder="Cédula / Pasaporte" required />
        <input name="nombre_completo" placeholder="Nombre completo" required />
        <input name="pais_origen" value="Venezuela" required />
        <input name="idioma_principal" value="Español" required />
      `,
      Guia: `
        <input name="nro_rtn" placeholder="Nro RTN único" required />
        <input name="codigo_licencia" placeholder="Licencia MPPTT" required />
        <input name="anos_experiencia" type="number" value="3" placeholder="Años exp." required />
        <input name="tarifa_horaria_bs" type="number" step="0.01" value="400.00" placeholder="Tarifa Bs/h" required />
        <input name="zona_asignada" placeholder="Zona asignada" required />
      `,
      Comercio: `
        <input name="rif_comercio" placeholder="RIF (J-...)" required />
        <input name="razon_social" placeholder="Razón social única" required />
        <select name="categoria_comercial"><option value="Gastronomia">Gastronomia</option><option value="Hospedaje">Hospedaje</option><option value="Artesania">Artesania</option><option value="Operador Receptivo">Operador Receptivo</option></select>
        <input name="aforo_maximo" type="number" value="30" placeholder="Aforo" required />
        <input name="permiso_sanitario" placeholder="Permiso sanitario" required />
        <input name="horario_operativo" value="Lun-Dom 08:00-18:00" required />
      `,
      Institucion: `
        <input name="rif_institucional" placeholder="RIF (G-...)" required />
        <input name="denominacion_ente" placeholder="Denominación única" required />
        <select name="nivel_territorial"><option value="Nacional">Nacional</option><option value="Estadal">Estadal</option><option value="Municipal">Municipal</option><option value="Comunal">Comunal</option></select>
        <input name="funcionario_enlace" placeholder="Funcionario enlace" required />
        <input name="cargo_funcionario" placeholder="Cargo" required />
        <input name="gaceta_decreto" placeholder="Gaceta / Decreto" required />
      `
    };
    const epMap = {
      Visitante: '/api/modulo-c/visitantes',
      Guia: '/api/modulo-c/guias',
      Comercio: '/api/modulo-c/comercios',
      Institucion: '/api/modulo-c/instituciones'
    };
    form.innerHTML = common + specifics[tipo] + `<button type="submit" class="btn-primary">Registrar ${tipo} 7A (SP)</button>`;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const payload = Object.fromEntries(new FormData(e.target).entries());
      try {
        await ApiClient.request(epMap[tipo], { method: 'POST', body: JSON.stringify(payload) });
        ApiClient.showAlert(`${tipo} creado atómicamente en USUARIO + subclase 7A.`);
        e.target.reset();
        this.loadUsuarios();
      } catch (err) { ApiClient.showAlert(err.message, true); }
    };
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
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async loadCredenciales() {
    const wrap = document.getElementById('cCredencialesTable');
    try {
      const res = await ApiClient.request('/api/modulo-c/credenciales');
      wrap.innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Usuario</th><th>Tipo</th><th>Estado</th><th>Expira</th><th>Acción</th></tr></thead>
          <tbody>
            ${(res.data || []).map((c) => `
              <tr>
                <td>${c.id_credencial}</td>
                <td>${c.email}</td>
                <td>${c.tipo_usuario}</td>
                <td><strong>${c.estado_credencial}</strong></td>
                <td>${String(c.fecha_expiracion).slice(0, 16).replace('T', ' ')}</td>
                <td>
                  ${c.estado_credencial === 'Activa'
                    ? `<button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.revocar(${c.id_credencial})">Revocar (SP)</button>`
                    : '—'}
                </td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async revocar(id) {
    try {
      await ApiClient.request(`/api/modulo-c/credenciales/${id}/revocar`, { method: 'POST' });
      ApiClient.showAlert(`Credencial #${id} revocada vía sp_revocar_credencial.`);
      this.loadCredenciales();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  },

  async loadServicios() {
    const wrap = document.getElementById('cServiciosTable');
    try {
      const res = await ApiClient.request('/api/modulo-c/servicios');
      wrap.innerHTML = `
        <table>
          <thead><tr><th>ID</th><th>Comercio</th><th>Servicio</th><th>Precio Bs</th><th>Desc. Pase</th><th>Acción</th></tr></thead>
          <tbody>
            ${(res.data || []).map((s) => `
              <tr>
                <td>${s.id_servicio}</td><td>${s.razon_social}</td><td>${s.nombre_servicio}</td>
                <td>${s.precio_referencial_bs}</td><td>${s.descuento_pct_con_pase}%</td>
                <td><button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.delServicio(${s.id_servicio})">Eliminar</button></td>
              </tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) { wrap.innerHTML = `<p style="color:#b91c1c;">${err.message}</p>`; }
  },

  async delServicio(id) {
    try {
      await ApiClient.request(`/api/modulo-c/servicios/${id}`, { method: 'DELETE' });
      ApiClient.showAlert(`Servicio #${id} eliminado.`);
      this.loadServicios();
    } catch (err) { ApiClient.showAlert(err.message, true); }
  }
};
