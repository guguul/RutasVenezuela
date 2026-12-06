/**
 * CAPA VISTA (MVC) — Módulo C: Actores, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 *
 * Secciones de la pestaña:
 *   1. Inicio de sesión y Mi cuenta (pantalla "Ingreso de Credenciales" de los
 *      mockups de la Entrega 1), registro de visitantes y cambio de contraseña.
 *   2. CRUD-05: directorio de guías (CC-05), directorio de comercios, padrón de
 *      actores (Opción 7A) con ficha, modificación, suspensión y baja, y alta de
 *      guías, comercios e instituciones.
 *   3. Catálogo de servicios comerciales (cada comercio gestiona los suyos) y
 *      CC-09 (servicios a lo largo de una ruta).
 *
 * Con sesión, el Módulo C opera con el rol de PostgreSQL del actor; sin sesión,
 * con el rol del selector "Rol Activo RBAC", igual que el resto de la aplicación.
 * Los permisos los decide PostgreSQL: si un rol no puede hacer algo, la tabla
 * muestra el error 403 que devuelve el servidor.
 */
const ModuloCView = {
  CLAVE_SESION: 'rvSesionModuloC',
  sesion: null, // { token, actor } del actor que inició sesión
  perfil: 'Visitante',
  subtab: 'sesion',
  tipoAlta: 'Guia',
  servicioEnEdicion: null,
  serviciosCargados: [],

  estadoGuias: { page: 1, limit: 5, sortBy: 'ranking', sortDir: 'ASC', q: '', idioma: '', tarifa_max: '' },
  estadoComercios: { page: 1, limit: 5, sortBy: 'nombre', sortDir: 'ASC', q: '', categoria: '' },
  estadoActores: { page: 1, limit: 8, sortBy: 'id_usuario', sortDir: 'ASC', q: '', tipo_usuario: '', estado_cuenta: '' },
  estadoServicios: { page: 1, limit: 8, sortBy: 'codigo', sortDir: 'ASC', q: '', tipologia: '', id_comercio: '' },

  // Perfiles de acceso (fn_autenticar_actor).
  perfiles: {
    Visitante: { titulo: 'Turista / Visitante' },
    Guia: { titulo: 'Guía / Baquiano' },
    Comercio: { titulo: 'Comercio Aliado' },
    Institucion: { titulo: 'Ente Público' }
  },

  // Dominios de los CHECK de 03_ddl_tablas_modulo_c_javier.sql.
  CATEGORIAS: ['Gastronomia', 'Hospedaje', 'Sanitario', 'Alquiler de equipos', 'Artesania', 'Operador receptivo'],
  TIPOLOGIAS: ['Gastronomia', 'Hospedaje', 'Sanitario', 'Alquiler de equipos', 'Artesania', 'Transporte especializado'],
  NIVELES: ['Nacional', 'Estadal', 'Municipal'],
  GRUPOS_SANGUINEOS: ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],

  // ==========================================================================
  // UTILIDADES
  // ==========================================================================

  // Escapa el texto que viene de la base de datos antes de ponerlo en el HTML.
  esc(valor) {
    const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(valor ?? '').replace(/[&<>"']/g, (c) => reemplazos[c]);
  },

  // <option> de una lista, con el valor actual seleccionado.
  opciones(lista, actual = '') {
    return lista.map((v) => `<option value="${v}" ${v === actual ? 'selected' : ''}>${v}</option>`).join('');
  },

  // Campo con etiqueta para los formularios de modificación.
  campo(etiqueta, control) {
    return `<label style="font-size:0.78rem;color:var(--muted);">${etiqueta}<br>${control}</label>`;
  },

  bs(monto) {
    return `Bs ${Number(monto).toFixed(2)}`;
  },

  // Peticiones del Módulo C: con sesión se envía el token y el servidor usa el
  // rol del actor; sin sesión solo va el rol del selector (cabecera x-pg-role).
  api(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (this.sesion) headers.Authorization = `Bearer ${this.sesion.token}`;
    return ApiClient.request(url, { ...options, headers });
  },

  // La sesión se guarda en sessionStorage: dura mientras la pestaña esté abierta.
  guardarSesion(sesion) {
    this.sesion = sesion;
    if (sesion) sessionStorage.setItem(this.CLAVE_SESION, JSON.stringify(sesion));
    else sessionStorage.removeItem(this.CLAVE_SESION);
  },

  // Encabezado ordenable: data-sort es la columna de la whitelist del backend.
  th(col, texto, estado) {
    if (!col) return `<th style="cursor:default;">${texto}</th>`;
    const flecha = estado.sortBy === col ? (estado.sortDir === 'ASC' ? ' ▲' : ' ▼') : '';
    return `<th data-sort="${col}">${texto}${flecha}</th>`;
  },

  // Tabla con orden por columna y paginado (mismo esquema de CRUD-01 de Gabriel).
  // columnas: [[columna de orden o null, título], ...]; fila: función que pinta una fila.
  async cargarTabla({ url, estado, wrapId, columnas, fila, recargar }) {
    const wrap = document.getElementById(wrapId);
    try {
      const res = await this.api(`${url}?${new URLSearchParams(estado).toString()}`);
      const rows = res.data || [];
      const paginas = Math.max(1, Math.ceil(res.total / res.limit));
      wrap.innerHTML = `
        <table>
          <thead><tr>${columnas.map(([col, texto]) => this.th(col, texto, estado)).join('')}</tr></thead>
          <tbody>
            ${rows.length ? rows.map(fila).join('') : `<tr><td colspan="${columnas.length}">Sin registros.</td></tr>`}
          </tbody>
        </table>
        <div class="pagination">
          <span>Página ${res.page} de ${paginas} (${res.total} registros)</span>
          <div>
            <button data-pag="-1" class="btn-outline" ${res.page <= 1 ? 'disabled' : ''}>Anterior</button>
            <button data-pag="1" class="btn-outline" ${res.page >= paginas ? 'disabled' : ''}>Siguiente</button>
          </div>
        </div>
      `;
      wrap.querySelectorAll('th[data-sort]').forEach((th) => {
        th.onclick = () => {
          const col = th.dataset.sort;
          estado.sortDir = estado.sortBy === col && estado.sortDir === 'ASC' ? 'DESC' : 'ASC';
          estado.sortBy = col;
          recargar();
        };
      });
      wrap.querySelectorAll('[data-pag]').forEach((btn) => {
        btn.onclick = () => {
          estado.page += Number(btn.dataset.pag);
          recargar();
        };
      });
      return rows;
    } catch (err) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
      return [];
    }
  },

  // ==========================================================================
  // ESTRUCTURA DE LA PESTAÑA
  // ==========================================================================
  async mount(container) {
    this.container = container;
    // Confirma que la sesión guardada sigue viva: el servidor la pierde si se
    // reinicia, si vence (8 horas) o si la cuenta se suspende.
    this.sesion = JSON.parse(sessionStorage.getItem(this.CLAVE_SESION) || 'null');
    if (this.sesion) {
      try {
        const res = await this.api('/api/modulo-c/sesion');
        this.guardarSesion({ token: this.sesion.token, actor: res.actor });
      } catch {
        this.guardarSesion(null);
      }
    }

    container.innerHTML = `
      <div class="toolbar" style="margin-bottom:6px;">
        <button data-sub="sesion">Inicio de Sesión y Mi Cuenta</button>
        <button data-sub="actores">CRUD-05: Actores y Directorios (CC-05)</button>
        <button data-sub="servicios">Servicios Comerciales y CC-09</button>
      </div>
      <p id="cEstadoSesion" style="font-size:0.85rem;color:var(--muted);margin:0 0 14px;"></p>
      <div id="cWorkspace"></div>
    `;
    container.querySelectorAll('[data-sub]').forEach((btn) => {
      btn.onclick = () => this.cambiarSub(btn.dataset.sub);
    });

    // El aviso de rol se actualiza si cambian el selector de arriba.
    if (!this.escuchaSelector) {
      document.getElementById('roleSelect').addEventListener('change', () => this.pintarEstadoSesion());
      this.escuchaSelector = true;
    }

    this.cambiarSub(this.subtab);
  },

  cambiarSub(sub) {
    this.subtab = sub;
    this.container.querySelectorAll('[data-sub]').forEach((btn) => {
      btn.className = btn.dataset.sub === sub ? 'btn-primary' : 'btn-outline';
    });
    this.pintarEstadoSesion();
    const secciones = {
      sesion: () => (this.sesion ? this.renderMiCuenta() : this.renderAcceso()),
      actores: () => this.renderActores(),
      servicios: () => this.renderServicios()
    };
    secciones[sub]();
  },

  pintarEstadoSesion() {
    const el = document.getElementById('cEstadoSesion');
    if (!el) return;
    if (this.sesion) {
      const a = this.sesion.actor;
      el.innerHTML = `Sesión: <strong>${this.esc(a.nombre_mostrar)}</strong> (${this.esc(a.tipo_usuario)}) — el Módulo C opera con el rol <strong>${this.esc(a.rol_bd)}</strong>.`;
    } else {
      el.innerHTML = `Sin sesión — el Módulo C opera con el rol del selector: <strong>${this.esc(ApiClient.getRole())}</strong>.`;
    }
  },

  workspace() {
    return document.getElementById('cWorkspace');
  },

  // ==========================================================================
  // 1. INICIO DE SESIÓN Y MI CUENTA
  // ==========================================================================
  renderAcceso() {
    this.workspace().innerHTML = `
      <div class="card" id="cCardLogin"></div>

      <div class="card">
        <h2>Registro de Visitante (sp_registrar_visitante)</h2>
        <p style="color:var(--muted);margin-top:0;">
          El turista crea su propia cuenta. Guías, comercios e instituciones los registra el administrador.
          La contraseña debe tener al menos 8 caracteres con letras y números (RL-C06).
        </p>
        <form id="cFormRegistro" class="grid-form">
          <input name="email" type="email" placeholder="Correo electrónico" required />
          <input name="clave" type="password" placeholder="Contraseña" minlength="8" required />
          <select name="tipo_doc">
            <option value="Cedula">Cédula</option>
            <option value="Pasaporte">Pasaporte</option>
          </select>
          <input name="num_doc" placeholder="Número de documento" required />
          <input name="nombres" placeholder="Nombres" required />
          <input name="apellidos" placeholder="Apellidos" required />
          <input name="pais_origen" placeholder="País de origen" value="Venezuela" required />
          <input name="idioma_nativo" placeholder="Idioma nativo" value="Español" required />
          <input name="telefono_emergencia" placeholder="Teléfono de emergencia" required />
          <select name="grupo_sanguineo">
            <option value="">Grupo sanguíneo (opcional)</option>
            ${this.opciones(this.GRUPOS_SANGUINEOS)}
          </select>
          <input name="necesidad_accesibilidad" placeholder="Necesidad de accesibilidad (opcional)" />
          <button type="submit" class="btn-primary">Crear Cuenta de Visitante</button>
        </form>
      </div>
    `;

    this.renderLogin();

    document.getElementById('cFormRegistro').onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await ApiClient.request('/api/modulo-c/visitantes', { method: 'POST', body: JSON.stringify(datos) });
        this.perfil = 'Visitante';
        await this.iniciarSesion(
          { tipo_actor: 'Visitante', identificador: datos.num_doc, identificador2: datos.tipo_doc, clave: datos.clave },
          `Cuenta de visitante creada (id ${res.id_usuario}) y sesión iniciada.`
        );
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };
  },

  renderLogin() {
    const card = document.getElementById('cCardLogin');
    card.innerHTML = `
      <h2>Inicio de Sesión de Actores (Módulo C — Javier Bonilla)</h2>
      <p style="color:var(--muted);margin-top:0;">
        Seleccione su perfil y escriba su identificador y su contraseña. El administrador no inicia sesión:
        trabaja sin sesión con el selector en rol_admin_bd.
      </p>
      <div class="toolbar">
        ${Object.entries(this.perfiles).map(([tipo, p]) => `
          <button type="button" data-perfil="${tipo}" class="${tipo === this.perfil ? 'btn-primary' : 'btn-outline'}">${p.titulo}</button>
        `).join('')}
      </div>
      <form id="cFormLogin" class="grid-form">
        ${this.camposIdentificador()}
        <input name="clave" type="password" placeholder="Contraseña" required />
        <button type="submit" class="btn-primary">Iniciar Sesión</button>
      </form>
    `;

    card.querySelectorAll('[data-perfil]').forEach((btn) => {
      btn.onclick = () => {
        this.perfil = btn.dataset.perfil;
        this.renderLogin();
      };
    });

    document.getElementById('cFormLogin').onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      await this.iniciarSesion({ tipo_actor: this.perfil, ...datos });
    };
  },

  // Cada perfil se identifica distinto (fn_autenticar_actor):
  // visitante por su documento, guía por RTN y licencia, comercio e institución por RIF.
  camposIdentificador() {
    const campos = {
      Visitante: `
        <select name="identificador2">
          <option value="Cedula">Cédula</option>
          <option value="Pasaporte">Pasaporte</option>
        </select>
        <input name="identificador" placeholder="Número de documento" required />`,
      Guia: `
        <input name="identificador" placeholder="Número RTN (ej: RTN-00412)" required />
        <input name="identificador2" placeholder="Licencia de guía (ej: MPPTT-GUIA-8821)" required />`,
      Comercio: '<input name="identificador" placeholder="RIF del comercio (ej: J-40912834-1)" required />',
      Institucion: '<input name="identificador" placeholder="RIF de la institución (ej: G-20004512-9)" required />'
    };
    return campos[this.perfil];
  },

  async iniciarSesion(datos, mensaje) {
    try {
      const res = await ApiClient.request('/api/modulo-c/sesion', { method: 'POST', body: JSON.stringify(datos) });
      this.guardarSesion({ token: res.token, actor: res.actor });
      ApiClient.showAlert(mensaje || `Sesión iniciada: ${res.actor.nombre_mostrar} (rol ${res.actor.rol_bd}).`);
      this.cambiarSub('sesion');
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  renderMiCuenta() {
    const a = this.sesion.actor;
    this.workspace().innerHTML = `
      <div class="card">
        <h2>Mi Cuenta — Sesión Activa</h2>
        <table style="max-width:640px;">
          <tbody>
            <tr><th style="cursor:default;">ID de usuario</th><td>${this.esc(a.id_usuario)}</td></tr>
            <tr><th style="cursor:default;">Tipo de actor</th><td>${this.esc(a.tipo_usuario)}</td></tr>
            <tr><th style="cursor:default;">Nombre</th><td>${this.esc(a.nombre_mostrar)}</td></tr>
            <tr><th style="cursor:default;">Correo</th><td>${this.esc(a.email)}</td></tr>
            <tr><th style="cursor:default;">Rol de PostgreSQL</th><td><strong>${this.esc(a.rol_bd)}</strong></td></tr>
          </tbody>
        </table>
        <p style="color:var(--muted);">
          Mientras la sesión esté abierta, el Módulo C opera con el rol <strong>${this.esc(a.rol_bd)}</strong>
          aunque cambie el selector «Rol Activo RBAC»; los demás módulos siguen usando el selector.
        </p>
        <div class="toolbar">
          <button id="cBtnCerrarSesion" class="btn-outline">Cerrar Sesión</button>
        </div>
      </div>

      <div class="card">
        <h2>Cambiar Contraseña (sp_cambiar_clave)</h2>
        <form id="cFormClave" class="grid-form">
          <input name="clave_actual" type="password" placeholder="Contraseña actual" required />
          <input name="clave_nueva" type="password" placeholder="Contraseña nueva (RL-C06)" minlength="8" required />
          <input name="confirmacion" type="password" placeholder="Repita la contraseña nueva" required />
          <button type="submit" class="btn-primary">Cambiar Contraseña</button>
        </form>
      </div>
    `;

    document.getElementById('cBtnCerrarSesion').onclick = async () => {
      try {
        await this.api('/api/modulo-c/sesion', { method: 'DELETE' });
      } catch {
        // Si el servidor ya no tenía la sesión, igual se borra en el navegador.
      }
      this.guardarSesion(null);
      ApiClient.showAlert('Sesión cerrada.');
      this.cambiarSub('sesion');
    };

    document.getElementById('cFormClave').onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      if (datos.clave_nueva !== datos.confirmacion) {
        ApiClient.showAlert('La contraseña nueva y su confirmación no coinciden.', true);
        return;
      }
      try {
        await this.api(`/api/modulo-c/usuarios/${a.id_usuario}/clave`, {
          method: 'PATCH',
          body: JSON.stringify({ clave_actual: datos.clave_actual, clave_nueva: datos.clave_nueva })
        });
        ApiClient.showAlert('Contraseña actualizada.');
        e.target.reset();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };
  },

  // ==========================================================================
  // 2. CRUD-05: ACTORES Y DIRECTORIOS
  // ==========================================================================
  renderActores() {
    const g = this.estadoGuias;
    const c = this.estadoComercios;
    const u = this.estadoActores;
    this.workspace().innerHTML = `
      <div class="card">
        <h2>CC-05: Directorio de Guías (ranking por trayectoria y tarifa)</h2>
        <div class="toolbar">
          <input id="cGuiaQ" placeholder="Buscar por nombre o zona..." value="${this.esc(g.q)}" />
          <input id="cGuiaIdioma" placeholder="Idioma (ej: Inglés)" value="${this.esc(g.idioma)}" />
          <input id="cGuiaTarifa" type="number" min="0" step="0.01" placeholder="Tarifa máxima (Bs/h)" value="${this.esc(g.tarifa_max)}" />
          <button id="cGuiaBuscar" class="btn-primary">Buscar</button>
        </div>
        <div id="cGuiasTabla"></div>
      </div>

      <div class="card">
        <h2>Directorio de Comercios Aliados</h2>
        <div class="toolbar">
          <input id="cComercioQ" placeholder="Buscar por nombre o parroquia..." value="${this.esc(c.q)}" />
          <select id="cComercioCategoria">
            <option value="">Todas las categorías</option>
            ${this.opciones(this.CATEGORIAS, c.categoria)}
          </select>
          <button id="cComercioBuscar" class="btn-primary">Buscar</button>
        </div>
        <div id="cComerciosTabla"></div>
      </div>

      <div class="card">
        <h2>CRUD-05: Padrón de Actores (Opción 7A) — Administrador e Institución</h2>
        <div class="toolbar">
          <input id="cActorQ" placeholder="Buscar por correo, nombre o identificador..." value="${this.esc(u.q)}" />
          <select id="cActorTipo">
            <option value="">Todos los tipos</option>
            ${this.opciones(['Visitante', 'Guia', 'Comercio', 'Institucion'], u.tipo_usuario)}
          </select>
          <select id="cActorEstado">
            <option value="">Todos los estados</option>
            ${this.opciones(['Activa', 'Suspendida', 'Inactiva'], u.estado_cuenta)}
          </select>
          <button id="cActorBuscar" class="btn-primary">Buscar</button>
        </div>
        <div id="cActoresTabla"></div>
        <div id="cFichaActor"></div>
      </div>

      <div class="card">
        <h2>Alta de Actores 7A (sp_registrar_guia / comercio / institucion)</h2>
        <p style="color:var(--muted);margin-top:0;">
          Lo hace el administrador (sin sesión, selector en rol_admin_bd): inserta la superclase USUARIO y la
          subclase en la misma transacción. Los turistas se registran solos en «Inicio de Sesión».
        </p>
        <div class="toolbar">
          <button type="button" data-alta="Guia">Guía</button>
          <button type="button" data-alta="Comercio">Comercio Aliado</button>
          <button type="button" data-alta="Institucion">Institución</button>
        </div>
        <form id="cFormAlta" class="grid-form"></form>
      </div>
    `;

    document.getElementById('cGuiaBuscar').onclick = () => {
      Object.assign(g, {
        page: 1,
        q: document.getElementById('cGuiaQ').value,
        idioma: document.getElementById('cGuiaIdioma').value,
        tarifa_max: document.getElementById('cGuiaTarifa').value
      });
      this.cargarGuias();
    };
    document.getElementById('cComercioBuscar').onclick = () => {
      Object.assign(c, {
        page: 1,
        q: document.getElementById('cComercioQ').value,
        categoria: document.getElementById('cComercioCategoria').value
      });
      this.cargarComercios();
    };
    document.getElementById('cActorBuscar').onclick = () => {
      Object.assign(u, {
        page: 1,
        q: document.getElementById('cActorQ').value,
        tipo_usuario: document.getElementById('cActorTipo').value,
        estado_cuenta: document.getElementById('cActorEstado').value
      });
      this.cargarActores();
    };
    this.workspace().querySelectorAll('[data-alta]').forEach((btn) => {
      btn.onclick = () => {
        this.tipoAlta = btn.dataset.alta;
        this.renderFormAlta();
      };
    });

    this.renderFormAlta();
    this.cargarGuias();
    this.cargarComercios();
    this.cargarActores();
  },

  cargarGuias() {
    return this.cargarTabla({
      url: '/api/modulo-c/guias/directorio',
      estado: this.estadoGuias,
      wrapId: 'cGuiasTabla',
      recargar: () => this.cargarGuias(),
      columnas: [['ranking', 'Ranking'], ['nombre', 'Guía'], ['zona', 'Zona asignada'], ['anos', 'Años'],
        ['tarifa', 'Tarifa por hora'], [null, 'Idiomas']],
      fila: (r) => `
        <tr>
          <td><strong>#${this.esc(r.ranking_guia)}</strong></td>
          <td><strong>${this.esc(r.nombre_completo)}</strong><br><small>${this.esc(r.acreditacion_oficial)}</small></td>
          <td>${this.esc(r.zona_asignada)}</td>
          <td>${this.esc(r.anos_trayectoria)}</td>
          <td>${this.bs(r.tarifa_horaria)}</td>
          <td>${this.esc(r.idiomas || '-')}</td>
        </tr>`
    });
  },

  cargarComercios() {
    return this.cargarTabla({
      url: '/api/modulo-c/comercios/directorio',
      estado: this.estadoComercios,
      wrapId: 'cComerciosTabla',
      recargar: () => this.cargarComercios(),
      columnas: [['nombre', 'Comercio'], ['categoria', 'Categoría'], [null, 'Ubicación'], [null, 'Horario'],
        ['aforo', 'Aforo'], ['servicios', 'Servicios']],
      fila: (r) => `
        <tr>
          <td><strong>${this.esc(r.razon_social)}</strong><br><small>${this.esc(r.rif_comercio)}</small></td>
          <td>${this.esc(r.categoria_comercial)}</td>
          <td>${this.esc(r.ubicacion)}</td>
          <td>${this.esc(r.horario_atencion)}</td>
          <td>${this.esc(r.aforo_max)}</td>
          <td>
            ${this.esc(r.servicios)}
            <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.verServiciosDe(${Number(r.id_usuario)})">Ver servicios</button>
          </td>
        </tr>`
    });
  },

  cargarActores() {
    return this.cargarTabla({
      url: '/api/modulo-c/usuarios',
      estado: this.estadoActores,
      wrapId: 'cActoresTabla',
      recargar: () => this.cargarActores(),
      columnas: [['id_usuario', 'ID'], ['nombre', 'Actor'], ['tipo_usuario', 'Subclase 7A'], ['email', 'Correo'],
        ['estado_cuenta', 'Estado'], ['fecha_registro', 'Registro'], [null, 'Acciones CRUD-05']],
      fila: (r) => {
        const id = Number(r.id_usuario);
        const alternar = r.estado_cuenta === 'Activa'
          ? `<button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.cambiarEstadoActor(${id}, 'Suspendida')">Suspender</button>`
          : `<button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.cambiarEstadoActor(${id}, 'Activa')">Reactivar</button>`;
        return `
          <tr>
            <td>${id}</td>
            <td><strong>${this.esc(r.nombre)}</strong><br><small>${this.esc(r.identificador)}</small></td>
            <td>${this.esc(r.tipo_usuario)}</td>
            <td>${this.esc(r.email)}</td>
            <td>${this.esc(r.estado_cuenta)}</td>
            <td>${this.esc(String(r.fecha_registro).slice(0, 10))}</td>
            <td>
              <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.verActor(${id})">Ficha</button>
              ${alternar}
              ${r.estado_cuenta !== 'Inactiva'
                ? `<button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.darDeBaja(${id})">Baja lógica</button>`
                : ''}
            </td>
          </tr>`;
      }
    });
  },

  // Ficha del actor (USUARIO + subclase) y formulario para modificar sus datos.
  async verActor(id) {
    const wrap = document.getElementById('cFichaActor');
    try {
      const { data } = await this.api(`/api/modulo-c/usuarios/${id}`);
      const perfil = data.perfil || {};
      const filas = [
        ['Correo', data.email], ['Tipo de actor', data.tipo_usuario], ['Estado de la cuenta', data.estado_cuenta],
        ['Fecha de registro', String(data.fecha_registro).slice(0, 10)],
        ...Object.entries(perfil).filter(([k]) => k !== 'id_usuario').map(([k, v]) => [k.replace(/_/g, ' '), v])
      ];
      if (data.idiomas) filas.push(['idiomas', data.idiomas.join(', ')]);
      if (data.especialidades) filas.push(['especialidades', data.especialidades.join(', ') || '-']);

      wrap.innerHTML = `
        <h3 style="color:var(--primary);margin-top:18px;">Ficha del Actor #${Number(data.id_usuario)}</h3>
        <table style="max-width:720px;">
          <tbody>
            ${filas.map(([k, v]) => `<tr><th style="cursor:default;">${this.esc(k)}</th><td>${this.esc(v ?? '-')}</td></tr>`).join('')}
          </tbody>
        </table>
        <h3 style="color:var(--primary);">Modificar Datos (PUT /usuarios/${Number(data.id_usuario)})</h3>
        <p style="color:var(--muted);margin-top:0;">Los identificadores (documento, RTN, RIF) no se modifican.</p>
        <form id="cFormEditarActor" class="grid-form">
          ${this.campo('Correo', `<input name="email" type="email" value="${this.esc(data.email)}" required />`)}
          ${this.camposEdicion(data.tipo_usuario, perfil)}
          <button type="submit" class="btn-primary">Guardar Cambios</button>
        </form>
      `;

      document.getElementById('cFormEditarActor').onsubmit = async (e) => {
        e.preventDefault();
        const datos = Object.fromEntries(new FormData(e.target).entries());
        try {
          await this.api(`/api/modulo-c/usuarios/${Number(data.id_usuario)}`, { method: 'PUT', body: JSON.stringify(datos) });
          ApiClient.showAlert(`Datos del actor #${Number(data.id_usuario)} actualizados.`);
          this.cargarActores();
          this.verActor(Number(data.id_usuario));
        } catch (err) {
          ApiClient.showAlert(err.message, true);
        }
      };
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // Campos que se pueden modificar según la subclase (actualizarUsuario del modelo).
  camposEdicion(tipo, p) {
    const texto = (name, etiqueta, extra = '') =>
      this.campo(etiqueta, `<input name="${name}" value="${this.esc(p[name])}" ${extra} />`);
    if (tipo === 'Visitante') {
      return `
        ${texto('pais_origen', 'País de origen')}
        ${texto('idioma_nativo', 'Idioma nativo')}
        ${texto('telefono_emergencia', 'Teléfono de emergencia')}
        ${this.campo('Grupo sanguíneo', `<select name="grupo_sanguineo"><option value="">(sin cambio)</option>${this.opciones(this.GRUPOS_SANGUINEOS, p.grupo_sanguineo)}</select>`)}
        ${texto('necesidad_accesibilidad', 'Necesidad de accesibilidad')}`;
    }
    if (tipo === 'Guia') {
      return `
        ${texto('acreditacion_oficial', 'Acreditación oficial')}
        ${texto('anos_trayectoria', 'Años de trayectoria', 'type="number" min="0"')}
        ${texto('tarifa_horaria', 'Tarifa por hora (Bs)', 'type="number" min="0.01" step="0.01"')}
        ${texto('zona_asignada', 'Zona asignada')}`;
    }
    if (tipo === 'Comercio') {
      return `
        ${this.campo('Categoría', `<select name="categoria_comercial">${this.opciones(this.CATEGORIAS, p.categoria_comercial)}</select>`)}
        ${texto('aforo_max', 'Aforo máximo', 'type="number" min="1"')}
        ${texto('num_permiso_sanitario', 'Permiso sanitario')}
        ${texto('hora_apertura', 'Hora de apertura', 'type="time"')}
        ${texto('hora_cierre', 'Hora de cierre', 'type="time"')}
        ${texto('cuenta_bancaria', 'Cuenta bancaria (20 dígitos)')}`;
    }
    return `
      ${this.campo('Nivel de competencia', `<select name="nivel_competencia">${this.opciones(this.NIVELES, p.nivel_competencia)}</select>`)}
      ${texto('funcionario_enlace', 'Funcionario de enlace')}
      ${texto('decreto_adscripcion', 'Decreto de adscripción')}`;
  },

  async cambiarEstadoActor(id, estado) {
    try {
      await this.api(`/api/modulo-c/usuarios/${id}/estado`, { method: 'PATCH', body: JSON.stringify({ estado_cuenta: estado }) });
      ApiClient.showAlert(`Cuenta del actor #${id} ahora está "${estado}".`);
      this.cargarActores();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // Baja lógica: la cuenta pasa a "Inactiva" y se conserva su historial.
  async darDeBaja(id) {
    if (!confirm(`¿Dar de baja la cuenta del actor #${id}? No podrá iniciar sesión.`)) return;
    try {
      await this.api(`/api/modulo-c/usuarios/${id}`, { method: 'DELETE' });
      ApiClient.showAlert(`Baja lógica: la cuenta del actor #${id} quedó "Inactiva".`);
      this.cargarActores();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // Formulario de alta según la subclase elegida.
  renderFormAlta() {
    this.workspace().querySelectorAll('[data-alta]').forEach((btn) => {
      btn.className = btn.dataset.alta === this.tipoAlta ? 'btn-primary' : 'btn-outline';
    });
    const comunes = `
      <input name="email" type="email" placeholder="Correo electrónico" required />
      <input name="clave" type="password" placeholder="Contraseña inicial (RL-C06)" minlength="8" required />`;
    const campos = {
      Guia: `
        ${comunes}
        <input name="nombre_completo" placeholder="Nombre completo" required />
        <input name="nro_rtn" placeholder="RTN (RTN-00000)" required />
        <input name="cod_licencia" placeholder="Código de licencia" required />
        <input name="acreditacion_oficial" placeholder="Acreditación oficial" required />
        <input name="anos_trayectoria" type="number" min="0" placeholder="Años de trayectoria" required />
        <input name="tarifa_horaria" type="number" min="0.01" step="0.01" placeholder="Tarifa por hora (Bs)" required />
        <input name="zona_asignada" placeholder="Zona asignada" required />
        <input name="idiomas" placeholder="Idiomas, separados por coma (RL-C07)" required />
        <input name="especialidades" placeholder="Especialidades, separadas por coma" />`,
      Comercio: `
        ${comunes}
        <input name="rif_comercio" placeholder="RIF (J-00000000-0)" required />
        <input name="razon_social" placeholder="Razón social" required />
        <select name="categoria_comercial">${this.opciones(this.CATEGORIAS)}</select>
        <input name="aforo_max" type="number" min="1" placeholder="Aforo máximo" required />
        <input name="num_permiso_sanitario" placeholder="Permiso sanitario" required />
        ${this.campo('Hora de apertura', '<input name="hora_apertura" type="time" value="08:00" required />')}
        ${this.campo('Hora de cierre', '<input name="hora_cierre" type="time" value="18:00" required />')}
        <input name="cod_estado" placeholder="Código de estado (ej: DC)" value="DC" required />
        <input name="nombre_mun" placeholder="Municipio" value="Libertador" required />
        <input name="nombre_par" placeholder="Parroquia" value="Catedral" required />
        <input name="cuenta_bancaria" placeholder="Cuenta bancaria, 20 dígitos (opcional)" />`,
      Institucion: `
        ${comunes}
        <input name="rif_institucion" placeholder="RIF (G-00000000-0)" required />
        <input name="denominacion_oficial" placeholder="Denominación oficial" required />
        <select name="nivel_competencia">${this.opciones(this.NIVELES)}</select>
        <input name="funcionario_enlace" placeholder="Funcionario de enlace" required />
        <input name="decreto_adscripcion" placeholder="Decreto de adscripción" required />`
    };
    const rutas = { Guia: 'guias', Comercio: 'comercios', Institucion: 'instituciones' };

    const form = document.getElementById('cFormAlta');
    form.innerHTML = `${campos[this.tipoAlta]}<button type="submit" class="btn-primary">Registrar (SP)</button>`;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      try {
        const res = await this.api(`/api/modulo-c/${rutas[this.tipoAlta]}`, { method: 'POST', body: JSON.stringify(datos) });
        ApiClient.showAlert(`Actor registrado con id ${res.id_usuario} (USUARIO + subclase en una sola transacción).`);
        e.target.reset();
        this.cargarActores();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };
  },

  // ==========================================================================
  // 3. SERVICIOS COMERCIALES Y CC-09
  // ==========================================================================
  esComercio() {
    return this.sesion && this.sesion.actor.tipo_usuario === 'Comercio';
  },

  // El comercio gestiona solo sus servicios; el administrador (sin sesión), todos.
  puedeGestionar(servicio) {
    if (this.esComercio()) return Number(servicio.id_usuario_comercio) === Number(this.sesion.actor.id_usuario);
    return !this.sesion && ApiClient.getRole() === 'rol_admin_bd';
  },

  renderServicios() {
    const s = this.estadoServicios;
    this.workspace().innerHTML = `
      <div class="card">
        <h2>Catálogo de Servicios Comerciales</h2>
        <div class="toolbar">
          <input id="cServicioQ" placeholder="Buscar por servicio, descripción o comercio..." value="${this.esc(s.q)}" />
          <select id="cServicioTipologia">
            <option value="">Todas las tipologías</option>
            ${this.opciones(this.TIPOLOGIAS, s.tipologia)}
          </select>
          <button id="cServicioBuscar" class="btn-primary">Buscar</button>
          ${this.esComercio() ? '<button id="cMisServicios" class="btn-outline">Solo mis servicios</button>' : ''}
        </div>
        <div id="cFiltroComercio"></div>
        <div id="cServiciosTabla"></div>
      </div>

      <div class="card" id="cCardServicio"></div>

      <div class="card">
        <h2>CC-09: Servicios a lo Largo de una Ruta (fn_servicios_en_ruta)</h2>
        <form id="cFormCC09" class="toolbar">
          <input name="id_ruta" type="number" min="1" value="1" placeholder="ID de la ruta" required />
          <select name="tipologia">
            <option value="">Todas las tipologías</option>
            ${this.opciones(this.TIPOLOGIAS)}
          </select>
          <input name="desde" type="number" min="1" value="1" placeholder="Desde la escala" />
          <button type="submit" class="btn-primary">Consultar CC-09</button>
        </form>
        <div id="cCC09Tabla"></div>
      </div>
    `;

    document.getElementById('cServicioBuscar').onclick = () => {
      Object.assign(s, {
        page: 1,
        q: document.getElementById('cServicioQ').value,
        tipologia: document.getElementById('cServicioTipologia').value
      });
      this.cargarServicios();
    };
    if (this.esComercio()) {
      document.getElementById('cMisServicios').onclick = () => this.verServiciosDe(this.sesion.actor.id_usuario);
    }
    document.getElementById('cFormCC09').onsubmit = (e) => {
      e.preventDefault();
      this.consultarCC09(Object.fromEntries(new FormData(e.target).entries()));
    };

    this.renderFormServicio();
    this.cargarServicios();
  },

  // Abre el catálogo filtrado por un comercio (botón "Ver servicios").
  verServiciosDe(idComercio) {
    Object.assign(this.estadoServicios, { page: 1, q: '', tipologia: '', id_comercio: String(idComercio) });
    this.cambiarSub('servicios');
  },

  async cargarServicios() {
    const filtro = document.getElementById('cFiltroComercio');
    filtro.innerHTML = this.estadoServicios.id_comercio
      ? `<p style="font-size:0.85rem;">Mostrando solo los servicios del comercio #${this.esc(this.estadoServicios.id_comercio)}.
           <button id="cQuitarFiltro" class="btn-outline" style="padding:3px 7px;font-size:0.75rem;">Quitar filtro</button></p>`
      : '';
    if (this.estadoServicios.id_comercio) {
      document.getElementById('cQuitarFiltro').onclick = () => {
        Object.assign(this.estadoServicios, { page: 1, id_comercio: '' });
        this.cargarServicios();
      };
    }

    this.serviciosCargados = await this.cargarTabla({
      url: '/api/modulo-c/servicios',
      estado: this.estadoServicios,
      wrapId: 'cServiciosTabla',
      recargar: () => this.cargarServicios(),
      columnas: [['codigo', 'Código'], ['nombre', 'Servicio'], ['tipologia', 'Tipología'], ['comercio', 'Comercio'],
        ['precio', 'Precio'], ['descuento', 'Descuento con pase'], [null, 'Acciones']],
      fila: (r) => `
        <tr>
          <td>${this.esc(r.codigo_servicio)}</td>
          <td><strong>${this.esc(r.nombre_servicio)}</strong><br><small>${this.esc(r.descripcion_servicio || '')}</small></td>
          <td>${this.esc(r.tipologia_servicio)}</td>
          <td>${this.esc(r.razon_social)}<br><small>${this.esc(r.ubicacion)}</small></td>
          <td>${this.bs(r.precio_referencial_bs)}</td>
          <td>${Number(r.descuento_pct_con_pase).toFixed(2)} %</td>
          <td>
            ${this.puedeGestionar(r) ? `
              <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.editarServicio('${this.esc(r.codigo_servicio)}')">Editar</button>
              <button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.eliminarServicio('${this.esc(r.codigo_servicio)}')">Eliminar</button>
            ` : '-'}
          </td>
        </tr>`
    });
  },

  // Formulario para publicar un servicio o modificar el que se está editando.
  renderFormServicio() {
    const card = document.getElementById('cCardServicio');
    const sv = this.servicioEnEdicion || {};
    const editando = Boolean(this.servicioEnEdicion);
    card.innerHTML = `
      <h2>${editando ? `Modificar Servicio ${this.esc(sv.codigo_servicio)}` : 'Publicar Servicio'} (SERVICIO_COMERCIAL)</h2>
      <p style="color:var(--muted);margin-top:0;">
        Lo publica el comercio de la sesión a su nombre; el administrador sin sesión indica el ID del comercio.
        El precio debe ser mayor que 0 y el descuento con pase va de 0 a 100 %.
      </p>
      <form id="cFormServicio" class="grid-form">
        ${!this.sesion && !editando ? '<input name="id_usuario_comercio" type="number" min="1" placeholder="ID del comercio (solo administrador)" required />' : ''}
        <input name="nombre_servicio" placeholder="Nombre del servicio" value="${this.esc(sv.nombre_servicio)}" required />
        <select name="tipologia_servicio">${this.opciones(this.TIPOLOGIAS, sv.tipologia_servicio)}</select>
        <input name="descripcion_servicio" placeholder="Descripción (opcional)" value="${this.esc(sv.descripcion_servicio)}" />
        <input name="precio_referencial_bs" type="number" step="0.01" placeholder="Precio referencial (Bs)" value="${this.esc(sv.precio_referencial_bs)}" required />
        <input name="descuento_pct_con_pase" type="number" step="0.01" placeholder="Descuento con pase (%)" value="${this.esc(sv.descuento_pct_con_pase)}" />
        <button type="submit" class="btn-primary">${editando ? 'Guardar Cambios' : 'Publicar Servicio'}</button>
        ${editando ? '<button type="button" id="cCancelarServicio" class="btn-outline">Cancelar</button>' : ''}
      </form>
    `;

    if (editando) {
      document.getElementById('cCancelarServicio').onclick = () => {
        this.servicioEnEdicion = null;
        this.renderFormServicio();
      };
    }

    document.getElementById('cFormServicio').onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      try {
        if (editando) {
          await this.api(`/api/modulo-c/servicios/${encodeURIComponent(sv.codigo_servicio)}`, { method: 'PUT', body: JSON.stringify(datos) });
          ApiClient.showAlert(`Servicio ${sv.codigo_servicio} actualizado.`);
        } else {
          const res = await this.api('/api/modulo-c/servicios', { method: 'POST', body: JSON.stringify(datos) });
          ApiClient.showAlert(`Servicio publicado con el código ${res.codigo_servicio}.`);
        }
        this.servicioEnEdicion = null;
        this.renderFormServicio();
        this.cargarServicios();
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };
  },

  editarServicio(codigo) {
    this.servicioEnEdicion = this.serviciosCargados.find((r) => r.codigo_servicio === codigo) || null;
    this.renderFormServicio();
    document.getElementById('cCardServicio').scrollIntoView({ behavior: 'smooth' });
  },

  async eliminarServicio(codigo) {
    if (!confirm(`¿Eliminar el servicio ${codigo}?`)) return;
    try {
      await this.api(`/api/modulo-c/servicios/${encodeURIComponent(codigo)}`, { method: 'DELETE' });
      ApiClient.showAlert(`Servicio ${codigo} eliminado.`);
      if (this.servicioEnEdicion && this.servicioEnEdicion.codigo_servicio === codigo) {
        this.servicioEnEdicion = null;
        this.renderFormServicio();
      }
      this.cargarServicios();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // CC-09: servicios de una tipología en las escalas de una ruta, con los
  // minutos desde el inicio y desde la escala en la que va el visitante.
  async consultarCC09({ id_ruta, tipologia, desde }) {
    const wrap = document.getElementById('cCC09Tabla');
    try {
      const qs = new URLSearchParams({ tipologia, desde }).toString();
      const res = await this.api(`/api/modulo-c/rutas/${encodeURIComponent(id_ruta)}/servicios?${qs}`);
      const rows = res.data || [];
      wrap.innerHTML = rows.length ? `
        <table>
          <thead>
            <tr>
              <th style="cursor:default;">Escala</th><th style="cursor:default;">Hito cercano</th>
              <th style="cursor:default;">Servicio</th><th style="cursor:default;">Comercio</th>
              <th style="cursor:default;">Parroquia</th><th style="cursor:default;">Min. desde el inicio</th>
              <th style="cursor:default;">Min. desde su posición</th><th style="cursor:default;">Horario</th>
              <th style="cursor:default;">Precio</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                <td>${this.esc(r.num_secuencia)}</td>
                <td>${this.esc(r.hito_cercano || '-')}</td>
                <td><strong>${this.esc(r.nombre_servicio)}</strong><br><small>${this.esc(r.codigo_servicio)} · ${this.esc(r.tipologia_servicio)}</small></td>
                <td>${this.esc(r.razon_social)}</td>
                <td>${this.esc(r.parroquia)}</td>
                <td>${this.esc(r.minutos_desde_inicio)}</td>
                <td>${this.esc(r.minutos_desde_posicion)}</td>
                <td>${this.esc(r.horario_atencion)}</td>
                <td>${this.bs(r.precio_referencial_bs)}</td>
              </tr>`).join('')}
          </tbody>
        </table>` : '<p>No hay servicios de esa tipología en las escalas de la ruta.</p>';
    } catch (err) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  }
};

window.ModuloCView = ModuloCView;
