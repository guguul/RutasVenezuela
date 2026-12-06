/**
 * CAPA VISTA (MVC) — Módulo C: Actores, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 *
 * Inicio de sesión de actores (pantalla "Ingreso de Credenciales" de los
 * mockups de la Entrega 1): el actor elige su perfil, escribe su identificador
 * y su contraseña, y el servidor le entrega un token de sesión. Con sesión, el
 * Módulo C opera con el rol de PostgreSQL del actor; sin sesión, con el rol del
 * selector "Rol Activo RBAC", igual que el resto de la aplicación.
 */
const ModuloCView = {
  CLAVE_SESION: 'rvSesionModuloC',
  sesion: null, // { token, actor } del actor que inició sesión
  perfil: 'Visitante',

  // Perfiles de acceso y el identificador que pide cada uno.
  perfiles: {
    Visitante: { titulo: 'Turista / Visitante' },
    Guia: { titulo: 'Guía / Baquiano' },
    Comercio: { titulo: 'Comercio Aliado' },
    Institucion: { titulo: 'Ente Público' }
  },

  // Escapa el texto que viene de la base de datos antes de ponerlo en el HTML.
  esc(valor) {
    const reemplazos = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return String(valor ?? '').replace(/[&<>"']/g, (c) => reemplazos[c]);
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
    this.render();
  },

  render() {
    if (this.sesion) this.renderMiCuenta();
    else this.renderAcceso();
  },

  // --------------------------------------------------------------------------
  // SIN SESIÓN: ingreso de credenciales y registro de visitantes
  // --------------------------------------------------------------------------
  renderAcceso() {
    this.container.innerHTML = `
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
            ${['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((g) => `<option value="${g}">${g}</option>`).join('')}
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
        Seleccione su perfil y escriba su identificador y su contraseña. Sin sesión, el Módulo C usa el rol del
        selector «Rol Activo RBAC» (ahora: <strong>${this.esc(ApiClient.getRole())}</strong>); así trabaja el administrador.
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
      this.render();
    } catch (err) {
      ApiClient.showAlert(err.message, true);
    }
  },

  // --------------------------------------------------------------------------
  // CON SESIÓN: datos del actor, cambio de contraseña y cierre de sesión
  // --------------------------------------------------------------------------
  renderMiCuenta() {
    const a = this.sesion.actor;
    this.container.innerHTML = `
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
      this.render();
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
  }
};

window.ModuloCView = ModuloCView;
