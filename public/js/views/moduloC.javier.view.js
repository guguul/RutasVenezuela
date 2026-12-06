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
 *   4. CRUD-06: pases digitales. El visitante compra y cancela los suyos, el
 *      guía o comercio los canjea en el punto de acceso, cualquiera verifica un
 *      código (CC-06) y el administrador y la institución ven todos.
 *   5. Reportes REP-02 (resumen y detalle) y REP-05 con descarga CSV y PDF.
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
  estadoPases: { page: 1, limit: 8, sortBy: 'visita', sortDir: 'DESC', q: '', estado: '' },
  tipoReserva: 'Hito',
  reporte: 'rep02',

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

  // Campo con etiqueta arriba para todos los formularios y filtros.
  campo(etiqueta, control) {
    return `<div class="field"><label>${etiqueta}</label>${control}</div>`;
  },

  bs(monto) {
    return `Bs ${Number(monto).toFixed(2)}`;
  },

  // Fecha y hora local "AAAA-MM-DD HH:MM" (las fechas llegan en formato ISO).
  fecha(valor) {
    if (!valor) return '-';
    const d = new Date(valor);
    if (Number.isNaN(d.getTime())) return this.esc(valor);
    const dos = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${dos(d.getHours())}:${dos(d.getMinutes())}`;
  },

  // Descarga un reporte en CSV con el mismo rol (token o selector) con el que
  // se consulta, así PostgreSQL decide también quién puede exportarlo.
  async descargarCsv(url, archivo) {
    const headers = { 'x-pg-role': ApiClient.getRole() };
    if (this.sesion) headers.Authorization = `Bearer ${this.sesion.token}`;
    const res = await fetch(`${url}?format=csv`, { headers });
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      const err = body.error || {};
      throw new Error(err.type ? `[${err.code} — ${err.type}] ${err.message}` : err.message || 'No se pudo descargar el CSV.');
    }
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(await res.blob());
    enlace.download = archivo;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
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
    if (window.RbacBanner) window.RbacBanner.render();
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
        <button data-sub="pases">CRUD-06: Pases Digitales (CC-06)</button>
        <button data-sub="reportes">Reportes REP-02 y REP-05</button>
      </div>
      <p id="cEstadoSesion" style="font-size:0.85rem;color:var(--muted);margin:0 0 14px;"></p>
      <div id="cWorkspace"></div>
      <style>
        @media print { #cEstadoSesion { display: none; } }
      </style>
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
      servicios: () => this.renderServicios(),
      pases: () => this.renderPases(),
      reportes: () => this.renderReportes()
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
          ${this.campo('Correo electrónico', '<input name="email" type="email" placeholder="ejemplo@correo.ve" required />')}
          ${this.campo('Contraseña (mín. 8 caract., letras y números)', '<input name="clave" type="password" placeholder="RL-C06" minlength="8" required />')}
          ${this.campo('Tipo de documento', `
            <select name="tipo_doc">
              <option value="Cedula">Cédula</option>
              <option value="Pasaporte">Pasaporte</option>
            </select>`)}
          ${this.campo('Número de documento', '<input name="num_doc" placeholder="Ej. 29451022" required />')}
          ${this.campo('Nombres', '<input name="nombres" placeholder="Nombres del visitante" required />')}
          ${this.campo('Apellidos', '<input name="apellidos" placeholder="Apellidos del visitante" required />')}
          ${this.campo('País de origen', '<input name="pais_origen" value="Venezuela" required />')}
          ${this.campo('Idioma nativo', '<input name="idioma_nativo" value="Español" required />')}
          ${this.campo('Teléfono de emergencia', '<input name="telefono_emergencia" placeholder="+58 414 0000000" required />')}
          ${this.campo('Grupo sanguíneo (opcional)', `
            <select name="grupo_sanguineo">
              <option value="">(Sin especificar)</option>
              ${this.opciones(this.GRUPOS_SANGUINEOS)}
            </select>`)}
          ${this.campo('Necesidad de accesibilidad (opcional)', '<input name="necesidad_accesibilidad" placeholder="Ej. Ninguna / Silla de ruedas" />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Crear Cuenta de Visitante</button></div>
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
        ${this.campo('Contraseña de acceso', '<input name="clave" type="password" placeholder="Contraseña" required />')}
        <div class="field-actions"><button type="submit" class="btn-primary">Iniciar Sesión</button></div>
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
        ${this.campo('Tipo de documento', `
          <select name="identificador2">
            <option value="Cedula">Cédula</option>
            <option value="Pasaporte">Pasaporte</option>
          </select>`)}
        ${this.campo('Número de documento', '<input name="identificador" placeholder="Ej. 29451022" required />')}`,
      Guia: `
        ${this.campo('Número RTN', '<input name="identificador" placeholder="Ej. RTN-00412" required />')}
        ${this.campo('Código de licencia', '<input name="identificador2" placeholder="Ej. MPPTT-GUIA-8821" required />')}`,
      Comercio: this.campo('RIF del comercio aliado', '<input name="identificador" placeholder="Ej. J-40912834-1" required />'),
      Institucion: this.campo('RIF de la institución', '<input name="identificador" placeholder="Ej. G-20004512-9" required />')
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
          ${this.campo('Contraseña actual', '<input name="clave_actual" type="password" required />')}
          ${this.campo('Contraseña nueva (RL-C06)', '<input name="clave_nueva" type="password" minlength="8" required />')}
          ${this.campo('Repita la contraseña nueva', '<input name="confirmacion" type="password" required />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Cambiar Contraseña</button></div>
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
          ${this.campo('Buscar nombre o zona', `<input id="cGuiaQ" placeholder="Nombre o zona..." value="${this.esc(g.q)}" />`)}
          ${this.campo('Idioma', `<input id="cGuiaIdioma" placeholder="Ej. Inglés" value="${this.esc(g.idioma)}" />`)}
          ${this.campo('Tarifa máxima (Bs/h)', `<input id="cGuiaTarifa" type="number" min="0" step="0.01" placeholder="Ej. 80.00" value="${this.esc(g.tarifa_max)}" />`)}
          <div class="field-actions"><button id="cGuiaBuscar" class="btn-primary">Buscar</button></div>
        </div>
        <div id="cGuiasTabla"></div>
      </div>

      <div class="card">
        <h2>Directorio de Comercios Aliados</h2>
        <div class="toolbar">
          ${this.campo('Buscar comercio o parroquia', `<input id="cComercioQ" placeholder="Nombre o parroquia..." value="${this.esc(c.q)}" />`)}
          ${this.campo('Categoría comercial', `
            <select id="cComercioCategoria">
              <option value="">Todas las categorías</option>
              ${this.opciones(this.CATEGORIAS, c.categoria)}
            </select>`)}
          <div class="field-actions"><button id="cComercioBuscar" class="btn-primary">Buscar</button></div>
        </div>
        <div id="cComerciosTabla"></div>
      </div>

      <div class="card">
        <h2>CRUD-05: Padrón de Actores (Opción 7A) — Administrador e Institución</h2>
        <div class="toolbar">
          ${this.campo('Buscar actor', `<input id="cActorQ" placeholder="Correo, nombre o ID..." value="${this.esc(u.q)}" />`)}
          ${this.campo('Tipo de usuario', `
            <select id="cActorTipo">
              <option value="">Todos los tipos</option>
              ${this.opciones(['Visitante', 'Guia', 'Comercio', 'Institucion'], u.tipo_usuario)}
            </select>`)}
          ${this.campo('Estado de cuenta', `
            <select id="cActorEstado">
              <option value="">Todos los estados</option>
              ${this.opciones(['Activa', 'Suspendida', 'Inactiva'], u.estado_cuenta)}
            </select>`)}
          <div class="field-actions"><button id="cActorBuscar" class="btn-primary">Buscar</button></div>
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
      ${this.campo('Correo electrónico', '<input name="email" type="email" placeholder="correo@rutas.ve" required />')}
      ${this.campo('Contraseña inicial (RL-C06)', '<input name="clave" type="password" placeholder="Mín. 8 caract., letras y números" minlength="8" required />')}`;
    const campos = {
      Guia: `
        ${comunes}
        ${this.campo('Nombre completo del guía', '<input name="nombre_completo" placeholder="Nombre y apellido" required />')}
        ${this.campo('Número RTN (formato RTN-00000)', '<input name="nro_rtn" placeholder="RTN-00000" required />')}
        ${this.campo('Código de licencia', '<input name="cod_licencia" placeholder="MPPTT-GUIA-0000" required />')}
        ${this.campo('Acreditación oficial', '<input name="acreditacion_oficial" placeholder="INATUR / INPARQUES" required />')}
        ${this.campo('Años de trayectoria', '<input name="anos_trayectoria" type="number" min="0" value="3" required />')}
        ${this.campo('Tarifa horaria (Bs)', '<input name="tarifa_horaria" type="number" min="0.01" step="0.01" value="50.00" required />')}
        ${this.campo('Zona asignada', '<input name="zona_asignada" placeholder="Estado / Circuito" required />')}
        ${this.campo('Idiomas (separados por coma, ≥1 RL-C07)', '<input name="idiomas" placeholder="Español, Inglés" required />')}
        ${this.campo('Especialidades (opcional, por coma)', '<input name="especialidades" placeholder="Ecoturismo, Historia" />')}`,
      Comercio: `
        ${comunes}
        ${this.campo('RIF jurídico (J-00000000-0)', '<input name="rif_comercio" placeholder="J-00000000-0" required />')}
        ${this.campo('Razón social', '<input name="razon_social" placeholder="Nombre comercial" required />')}
        ${this.campo('Categoría comercial', `<select name="categoria_comercial">${this.opciones(this.CATEGORIAS)}</select>`)}
        ${this.campo('Aforo máximo (personas)', '<input name="aforo_max" type="number" min="1" value="30" required />')}
        ${this.campo('N° Permiso sanitario', '<input name="num_permiso_sanitario" placeholder="MSDS-CCS-2026-001" required />')}
        ${this.campo('Hora de apertura', '<input name="hora_apertura" type="time" value="08:00" required />')}
        ${this.campo('Hora de cierre', '<input name="hora_cierre" type="time" value="18:00" required />')}
        ${this.campo('Código de Estado (ej. DC)', '<input name="cod_estado" value="DC" required />')}
        ${this.campo('Municipio', '<input name="nombre_mun" value="Libertador" required />')}
        ${this.campo('Parroquia', '<input name="nombre_par" value="Catedral" required />')}
        ${this.campo('Cuenta bancaria (20 dígitos, opcional)', '<input name="cuenta_bancaria" placeholder="0102..." />')}`,
      Institucion: `
        ${comunes}
        ${this.campo('RIF institucional (G-00000000-0)', '<input name="rif_institucion" placeholder="G-00000000-0" required />')}
        ${this.campo('Denominación oficial', '<input name="denominacion_oficial" placeholder="Nombre del ente público" required />')}
        ${this.campo('Nivel de competencia', `<select name="nivel_competencia">${this.opciones(this.NIVELES)}</select>`)}
        ${this.campo('Funcionario de enlace', '<input name="funcionario_enlace" placeholder="Nombre del enlace" required />')}
        ${this.campo('Decreto de adscripción', '<input name="decreto_adscripcion" placeholder="G.O. / Decreto N°" required />')}`
    };
    const rutas = { Guia: 'guias', Comercio: 'comercios', Institucion: 'instituciones' };

    const form = document.getElementById('cFormAlta');
    form.innerHTML = `${campos[this.tipoAlta]}<div class="field-actions"><button type="submit" class="btn-primary">Registrar (SP)</button></div>`;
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
          ${this.campo('Buscar servicio o comercio', `<input id="cServicioQ" placeholder="Nombre o comercio..." value="${this.esc(s.q)}" />`)}
          ${this.campo('Tipología de servicio', `
            <select id="cServicioTipologia">
              <option value="">Todas las tipologías</option>
              ${this.opciones(this.TIPOLOGIAS, s.tipologia)}
            </select>`)}
          <div class="field-actions">
            <button id="cServicioBuscar" class="btn-primary">Buscar</button>
            ${this.esComercio() ? '<button id="cMisServicios" class="btn-outline">Solo mis servicios</button>' : ''}
          </div>
        </div>
        <div id="cFiltroComercio"></div>
        <div id="cServiciosTabla"></div>
      </div>

      <div class="card" id="cCardServicio"></div>

      <div class="card">
        <h2>CC-09: Servicios a lo Largo de una Ruta (fn_servicios_en_ruta)</h2>
        <form id="cFormCC09" class="toolbar">
          ${this.campo('ID de la Ruta', '<input name="id_ruta" type="number" min="1" value="1" required />')}
          ${this.campo('Tipología', `
            <select name="tipologia">
              <option value="">Todas las tipologías</option>
              ${this.opciones(this.TIPOLOGIAS)}
            </select>`)}
          ${this.campo('Desde escala N°', '<input name="desde" type="number" min="1" value="1" />')}
          <div class="field-actions"><button type="submit" class="btn-primary">Consultar CC-09</button></div>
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
        ${!this.sesion && !editando ? this.campo('ID del comercio oferente (solo admin)', '<input name="id_usuario_comercio" type="number" min="1" placeholder="Ej. 7" required />') : ''}
        ${this.campo('Nombre del servicio', `<input name="nombre_servicio" placeholder="Nombre del servicio" value="${this.esc(sv.nombre_servicio)}" required />`)}
        ${this.campo('Tipología', `<select name="tipologia_servicio">${this.opciones(this.TIPOLOGIAS, sv.tipologia_servicio)}</select>`)}
        ${this.campo('Descripción (opcional)', `<input name="descripcion_servicio" placeholder="Detalles del servicio" value="${this.esc(sv.descripcion_servicio)}" />`)}
        ${this.campo('Precio referencial (Bs)', `<input name="precio_referencial_bs" type="number" step="0.01" placeholder="0.00" value="${this.esc(sv.precio_referencial_bs)}" required />`)}
        ${this.campo('Descuento con pase (%)', `<input name="descuento_pct_con_pase" type="number" step="0.01" placeholder="0..100" value="${this.esc(sv.descuento_pct_con_pase)}" />`)}
        <div class="field-actions">
          <button type="submit" class="btn-primary">${editando ? 'Guardar Cambios' : 'Publicar Servicio'}</button>
          ${editando ? '<button type="button" id="cCancelarServicio" class="btn-outline">Cancelar</button>' : ''}
        </div>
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
  },

  // ==========================================================================
  // 4. CRUD-06: PASES DIGITALES (CC-06)
  // ==========================================================================
  renderPases() {
    const tipo = this.sesion ? this.sesion.actor.tipo_usuario : null;
    const validador = tipo === 'Guia' || tipo === 'Comercio';
    const p = this.estadoPases;
    this.workspace().innerHTML = `
      <div class="card" id="cCardVerificar">
        <h2>CC-06: Verificar un Pase por su Código${validador ? ' y Canjearlo' : ''}</h2>
        <p style="color:var(--muted);margin-top:0;">
          ${validador
            ? 'Punto de acceso: verifique el código y canjéelo. Solo lo canjea el validador asignado, el día de la visita y dentro del horario de atención (RL-C08).'
            : 'Cualquiera puede comprobar si un pase es auténtico y si sigue vigente (fn_verificar_credencial).'}
        </p>
        <form id="cFormVerificar" class="toolbar">
          ${this.campo('Código de verificación del pase', '<input name="codigo" placeholder="Ej. RV-6D1A9F27" required />')}
          <div class="field-actions">
            <button type="submit" class="btn-primary">Verificar (CC-06)</button>
            ${validador ? '<button type="button" id="cBtnCanjear" class="btn-secondary">Canjear Pase</button>' : ''}
          </div>
        </form>
        <div id="cResultadoVerificacion"></div>
      </div>

      ${tipo === 'Visitante' ? `
        <div class="card">
          <h2>Comprar Pase (sp_emitir_credencial)</h2>
          <p style="color:var(--muted);margin-top:0;">
            El pase sale a su nombre. Reserve un hito que exige pase o un servicio de un comercio aliado;
            el servicio lo valida el comercio que lo ofrece.
          </p>
          <div class="toolbar">
            <button type="button" data-reserva="Hito">Reservar Hito</button>
            <button type="button" data-reserva="Servicio">Reservar Servicio</button>
          </div>
          <form id="cFormCompra" class="grid-form"></form>
        </div>` : ''}

      ${!validador ? `
        <div class="card">
          <h2>${tipo === 'Visitante' ? 'Mis Pases' : 'CRUD-06: Pases Emitidos — Administrador e Institución'}</h2>
          <div class="toolbar">
            ${this.campo('Buscar código o reserva', `<input id="cPaseQ" placeholder="Código o reserva..." value="${this.esc(p.q)}" />`)}
            ${this.campo('Estado del pase', `
              <select id="cPaseEstado">
                <option value="">Todos los estados</option>
                ${this.opciones(['Emitida', 'Canjeada', 'Cancelada', 'Vencida'], p.estado)}
              </select>`)}
            <div class="field-actions">
              <button id="cPaseBuscar" class="btn-primary">Buscar</button>
              ${!this.sesion ? '<button id="cBtnVencer" class="btn-outline">Vencer Pases Atrasados (sp_vencer_credenciales)</button>' : ''}
            </div>
          </div>
          <div id="cPasesTabla"></div>
        </div>` : ''}
    `;

    document.getElementById('cFormVerificar').onsubmit = (e) => {
      e.preventDefault();
      this.verificarPase(new FormData(e.target).get('codigo'));
    };
    if (validador) {
      document.getElementById('cBtnCanjear').onclick = () => {
        this.canjearPase(document.querySelector('#cFormVerificar [name="codigo"]').value);
      };
    }
    if (tipo === 'Visitante') {
      this.workspace().querySelectorAll('[data-reserva]').forEach((btn) => {
        btn.onclick = () => {
          this.tipoReserva = btn.dataset.reserva;
          this.renderFormCompra();
        };
      });
      this.renderFormCompra();
    }
    if (!validador) {
      document.getElementById('cPaseBuscar').onclick = () => {
        Object.assign(p, {
          page: 1,
          q: document.getElementById('cPaseQ').value,
          estado: document.getElementById('cPaseEstado').value
        });
        this.cargarPases();
      };
      if (!this.sesion) document.getElementById('cBtnVencer').onclick = () => this.vencerPases();
      this.cargarPases();
    }
  },

  // El visitante ve solo sus pases; el administrador y la institución, todos.
  cargarPases() {
    const esVisitante = this.sesion && this.sesion.actor.tipo_usuario === 'Visitante';
    const puedeCancelar = esVisitante || (!this.sesion && ApiClient.getRole() === 'rol_admin_bd');
    return this.cargarTabla({
      url: '/api/modulo-c/credenciales',
      estado: this.estadoPases,
      wrapId: 'cPasesTabla',
      recargar: () => this.cargarPases(),
      columnas: [['codigo', 'Código'], ['reserva', 'Reserva'], [null, 'Validador'], ['visita', 'Visita'],
        [null, 'Personas'], ['monto', 'Monto'], ['estado', 'Estado'], [null, 'Canje'], [null, 'Acciones']],
      fila: (r) => {
        const codigo = this.esc(r.codigo_verificacion);
        return `
          <tr>
            <td><strong>${codigo}</strong>${esVisitante ? '' : `<br><small>Visitante #${Number(r.id_usuario)}</small>`}</td>
            <td>${this.esc(r.reserva)}<br><small>${this.esc(r.tipo_reserva)}</small></td>
            <td>${this.esc(r.validador)}</td>
            <td>${this.fecha(r.fecha_hora_visita)}</td>
            <td>${this.esc(r.nro_beneficiarios)}</td>
            <td>${this.bs(r.monto_abonado)}</td>
            <td>${this.esc(r.estado_credencial)}</td>
            <td>${this.fecha(r.fecha_hora_canje)}</td>
            <td>
              <button class="btn-outline" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.verificarDesdeTabla('${codigo}')">Verificar</button>
              ${puedeCancelar && r.estado_credencial === 'Emitida'
                ? `<button class="btn-secondary" style="padding:3px 7px;font-size:0.75rem;" onclick="ModuloCView.cancelarPase('${codigo}')">Cancelar</button>`
                : ''}
            </td>
          </tr>`;
      }
    });
  },

  // CC-06: muestra los datos del pase y si sigue vigente.
  async verificarPase(codigo) {
    const wrap = document.getElementById('cResultadoVerificacion');
    try {
      const { data } = await this.api(`/api/modulo-c/credenciales/${encodeURIComponent(String(codigo).trim())}/verificar`);
      const filas = [
        ['Código', data.codigo_verificacion], ['Visitante', data.visitante], ['Documento', data.documento],
        ['Reserva', `${data.tipo_reserva}: ${data.reserva}`], ['Validador', data.validador],
        ['Visita', this.fecha(data.fecha_hora_visita)], ['Beneficiarios', data.nro_beneficiarios],
        ['Monto abonado', this.bs(data.monto_abonado)], ['Estado', data.estado_credencial]
      ];
      wrap.innerHTML = `
        <p style="font-weight:700;color:${data.vigente ? 'var(--ok)' : 'var(--err)'};">
          ${data.vigente ? 'Pase auténtico y vigente.' : `Pase auténtico, pero no vigente (estado "${this.esc(data.estado_credencial)}").`}
        </p>
        <table style="max-width:720px;">
          <tbody>
            ${filas.map(([k, v]) => `<tr><th style="cursor:default;">${k}</th><td>${this.esc(v)}</td></tr>`).join('')}
          </tbody>
        </table>
      `;
    } catch (err) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  },

  verificarDesdeTabla(codigo) {
    document.querySelector('#cFormVerificar [name="codigo"]').value = codigo;
    this.verificarPase(codigo);
    document.getElementById('cCardVerificar').scrollIntoView({ behavior: 'smooth' });
  },

  // Canje en el punto de acceso (sp_canjear_credencial con el validador de la sesión).
  async canjearPase(codigo) {
    if (!String(codigo).trim()) {
      ApiClient.showAlert('Escriba el código del pase.', true);
      return;
    }
    try {
      const res = await this.api(`/api/modulo-c/credenciales/${encodeURIComponent(String(codigo).trim())}/canjear`, { method: 'POST' });
      ApiClient.showAlert(`Pase ${res.codigo_verificacion} canjeado.`);
      this.verificarPase(codigo);
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  async cancelarPase(codigo) {
    if (!confirm(`¿Cancelar el pase ${codigo}?`)) return;
    try {
      await this.api(`/api/modulo-c/credenciales/${encodeURIComponent(codigo)}/cancelar`, { method: 'POST' });
      ApiClient.showAlert(`Pase ${codigo} cancelado.`);
      this.cargarPases();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  async vencerPases() {
    try {
      const res = await this.api('/api/modulo-c/credenciales/vencer', { method: 'POST' });
      ApiClient.showAlert(`${res.vencidas} pase(s) pasaron a "Vencida".`);
      this.cargarPases();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // Formulario de compra: hito (con su validador) o servicio (lo valida su comercio).
  async renderFormCompra() {
    this.workspace().querySelectorAll('[data-reserva]').forEach((btn) => {
      btn.className = btn.dataset.reserva === this.tipoReserva ? 'btn-primary' : 'btn-outline';
    });
    const form = document.getElementById('cFormCompra');
    form.innerHTML = '<p>Cargando opciones...</p>';
    const comunes = `
      ${this.campo('Fecha y hora de la visita', '<input name="fecha_hora_visita" type="datetime-local" required />')}
      ${this.campo('Beneficiarios', '<input name="nro_beneficiarios" type="number" min="1" value="1" required />')}
      ${this.campo('Monto abonado (Bs)', '<input name="monto_abonado" type="number" min="0" step="0.01" required />')}`;

    try {
      if (this.tipoReserva === 'Hito') {
        const [hitos, guias, comercios] = await Promise.all([
          this.api('/api/modulo-c/hitos/con-pase'),
          this.api('/api/modulo-c/guias/directorio?limit=50&sortBy=nombre'),
          this.api('/api/modulo-c/comercios/directorio?limit=50&sortBy=nombre')
        ]);
        form.innerHTML = `
          ${this.campo('Hito que exige pase', `<select name="id_hito" required>
            ${hitos.data.map((h) => `<option value="${Number(h.id_hito)}">${this.esc(h.nombre)} — ${this.esc(h.ubicacion)}</option>`).join('')}
          </select>`)}
          ${this.campo('Quién valida el pase', `<select name="validador" required>
            <optgroup label="Guías">
              ${guias.data.map((g) => `<option value="guia:${Number(g.id_usuario)}">${this.esc(g.nombre_completo)}</option>`).join('')}
            </optgroup>
            <optgroup label="Comercios aliados">
              ${comercios.data.map((c) => `<option value="comercio:${Number(c.id_usuario)}">${this.esc(c.razon_social)}</option>`).join('')}
            </optgroup>
          </select>`)}
          ${comunes}
          <button type="submit" class="btn-primary">Comprar Pase</button>
        `;
      } else {
        const servicios = await this.api('/api/modulo-c/servicios?limit=50&sortBy=nombre');
        form.innerHTML = `
          ${this.campo('Servicio', `<select name="codigo_servicio" required>
            ${servicios.data.map((s) => `<option value="${this.esc(s.codigo_servicio)}">${this.esc(s.nombre_servicio)} — ${this.esc(s.razon_social)} (${this.bs(s.precio_referencial_bs)})</option>`).join('')}
          </select>`)}
          ${comunes}
          <button type="submit" class="btn-primary">Comprar Pase</button>
        `;
        // Monto sugerido: precio por persona con el descuento que da el pase.
        const sugerirMonto = () => {
          const s = servicios.data.find((x) => x.codigo_servicio === form.codigo_servicio.value);
          if (!s) return;
          const personas = Number(form.nro_beneficiarios.value) || 1;
          form.monto_abonado.value = (s.precio_referencial_bs * personas * (1 - s.descuento_pct_con_pase / 100)).toFixed(2);
        };
        form.codigo_servicio.onchange = sugerirMonto;
        form.nro_beneficiarios.oninput = sugerirMonto;
        sugerirMonto();
      }
    } catch (err) {
      form.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
      return;
    }

    form.onsubmit = async (e) => {
      e.preventDefault();
      const datos = Object.fromEntries(new FormData(e.target).entries());
      if (datos.validador) {
        const [rol, id] = datos.validador.split(':');
        datos[rol === 'guia' ? 'id_guia_validador' : 'id_comercio_validador'] = id;
        delete datos.validador;
      }
      try {
        const res = await this.api('/api/modulo-c/credenciales', { method: 'POST', body: JSON.stringify(datos) });
        ApiClient.showAlert(`Pase comprado. Su código de verificación es ${res.codigo_verificacion}.`);
        this.cargarPases();
        this.verificarDesdeTabla(res.codigo_verificacion);
      } catch (err) {
        ApiClient.showAlert(err.message, true);
      }
    };
  },

  // ==========================================================================
  // 5. REPORTES REP-02 Y REP-05 (CSV y PDF)
  // ==========================================================================
  REPORTES: {
    rep02: {
      titulo: 'REP-02: Redención de Pases por Hito y Servicio',
      descripcion: 'Pases emitidos, vigentes, canjeados, cancelados y vencidos por reserva, con personas atendidas, monto facturado y tasa de redención; subtotal por tipo de reserva y total general (ROLLUP). Vista vw_rep02_redencion_credenciales.',
      url: '/api/modulo-c/reportes/rep02',
      archivo: 'REP02_redencion_pases.csv'
    },
    rep02det: {
      titulo: 'REP-02: Detalle de Pases Emitidos',
      descripcion: 'Un renglón por pase, del más reciente al más antiguo, con su titular, validador, visita, monto y estado. Vista vw_rep02_detalle_credenciales.',
      url: '/api/modulo-c/reportes/rep02/detalle',
      archivo: 'REP02_detalle_pases.csv'
    },
    rep05: {
      titulo: 'REP-05: Monitoreo de Comercios Aliados y Servicios',
      descripcion: 'Por comercio activo: datos de operación, servicios ofertados, tipologías, tarifa promedio y experiencias promocionales activas. Vista vw_rep05_monitoreo_comercios_y_servicios.',
      url: '/api/modulo-c/reportes/rep05',
      archivo: 'REP05_monitoreo_comercios.csv'
    }
  },

  // Encabezados de las columnas de las vistas (las demás se muestran tal cual,
  // cambiando "_" por espacios).
  ETIQUETAS: {
    monto_facturado_bs: 'Monto facturado (Bs)',
    tasa_redencion_pct: 'Tasa de redención (%)',
    codigo_verificacion: 'Código',
    fecha_hora_visita: 'Visita',
    nro_beneficiarios: 'Personas',
    monto_abonado: 'Monto (Bs)',
    estado_credencial: 'Estado',
    fecha_hora_canje: 'Canje',
    id_usuario: 'ID',
    rif_comercio: 'RIF',
    razon_social: 'Razón social',
    categoria_comercial: 'Categoría',
    aforo_max: 'Aforo máx.',
    num_permiso_sanitario: 'Permiso sanitario',
    horario_atencion: 'Horario',
    total_servicios_ofertados: 'Servicios',
    tipologias_ofertadas: 'Tipologías',
    tarifa_promedio_bs: 'Tarifa promedio (Bs)',
    experiencias_promocionales_activas: 'Experiencias activas'
  },

  renderReportes() {
    this.workspace().innerHTML = `
      <div class="card">
        <div class="toolbar">
          <button data-rep="rep02">REP-02: Resumen</button>
          <button data-rep="rep02det">REP-02: Detalle de Pases</button>
          <button data-rep="rep05">REP-05: Comercios y Servicios</button>
          <button id="cBtnCsv" class="btn-outline">Descargar CSV</button>
          <button id="cBtnPdf" class="btn-outline">Imprimir / Exportar PDF</button>
        </div>
        <h2 id="cTituloReporte"></h2>
        <p id="cInfoReporte" style="color:var(--muted);margin-top:0;font-size:0.85rem;"></p>
        <div id="cTablaReporte"></div>
      </div>
    `;

    this.workspace().querySelectorAll('[data-rep]').forEach((btn) => {
      btn.onclick = () => {
        this.reporte = btn.dataset.rep;
        this.cargarReporte();
      };
    });
    document.getElementById('cBtnCsv').onclick = () => {
      const rep = this.REPORTES[this.reporte];
      this.descargarCsv(rep.url, rep.archivo).catch((err) => ApiClient.showAlert(err.message, true));
    };
    // El PDF se obtiene con "Guardar como PDF" del diálogo de impresión; la hoja
    // de estilos oculta la barra superior, las pestañas y los botones.
    document.getElementById('cBtnPdf').onclick = () => window.print();

    this.cargarReporte();
  },

  async cargarReporte() {
    const rep = this.REPORTES[this.reporte];
    this.workspace().querySelectorAll('[data-rep]').forEach((btn) => {
      btn.className = btn.dataset.rep === this.reporte ? 'btn-primary' : 'btn-outline';
    });
    const quien = this.sesion ? `${this.sesion.actor.nombre_mostrar} (${this.sesion.actor.rol_bd})` : ApiClient.getRole();
    document.getElementById('cTituloReporte').textContent = rep.titulo;
    document.getElementById('cInfoReporte').innerHTML =
      `${this.esc(rep.descripcion)}<br>Generado el ${this.fecha(new Date())} con el rol de ${this.esc(quien)}.`;

    const wrap = document.getElementById('cTablaReporte');
    try {
      const { data } = await this.api(rep.url);
      if (!data.length) {
        wrap.innerHTML = '<p>Sin registros para este reporte.</p>';
        return;
      }
      const columnas = Object.keys(data[0]);
      const titulo = (c) => this.ETIQUETAS[c] || c.replace(/_/g, ' ').replace(/^./, (l) => l.toUpperCase());
      const celda = (c, v) => (c.startsWith('fecha') ? this.fecha(v) : this.esc(v ?? '-'));
      wrap.innerHTML = `
        <table>
          <thead><tr>${columnas.map((c) => `<th style="cursor:default;">${titulo(c)}</th>`).join('')}</tr></thead>
          <tbody>
            ${data.map((r) => {
              // Subtotales y total general del ROLLUP en negrita.
              const total = Object.values(r).some((v) => /^(Subtotal|TOTAL)/.test(String(v)));
              return `<tr${total ? ' style="font-weight:700;background:#f8fafc;"' : ''}>
                ${columnas.map((c) => `<td>${celda(c, r[c])}</td>`).join('')}
              </tr>`;
            }).join('')}
          </tbody>
        </table>
        <p style="font-size:0.8rem;color:var(--muted);">${data.length} filas.</p>
      `;
    } catch (err) {
      wrap.innerHTML = `<p style="color:var(--err);">${this.esc(err.message)}</p>`;
    }
  }
};

window.ModuloCView = ModuloCView;
