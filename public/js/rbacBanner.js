/**
 * PANEL INFORMATIVO DEL ROL RBAC ACTIVO EN POSTGRESQL
 * Muestra en tiempo real cómo cambia SET LOCAL ROLE <rol> los permisos reales
 * sobre tablas, SPs y reportes dentro de PostgreSQL 16 (script 08_seguridad_rbac).
 */
window.RbacBanner = {
  collapsed: false,

  PERFILES: {
    rol_admin_bd: {
      titulo: 'rol_admin_bd — Administrador Integral del Núcleo OLTP',
      login: 'usr_admin_rv (supervisión completa)',
      puede: 'ALL PRIVILEGES en las 34 tablas, secuencias, procedimientos y vistas REP-01 a REP-05.',
      bloquea: 'Solo las reglas de negocio e integridad (Triggers RE-01..15, RL-C01..10, RL-D01..05).'
    },
    rol_institucion: {
      titulo: 'rol_institucion — Ente Público (IPC / INPARQUES / Alcaldías)',
      login: 'usr_ipc_patrimonio',
      puede: 'Leer/crear/editar Hitos, Horarios, Eventos, Recursos 3D, Anclajes RA, Vías, Paradas; solicitar prórrogas (PRORROGA) y cerrar incidencias; ver USUARIO (sin clave), VISITANTE, CREDENCIAL_ACCESO y Reportes REP-01..05.',
      bloquea: '403 al crear Rutas (RUTA_FIJA/DINAMICA), Experiencias Promocionales, Servicios Comerciales o comprar Pases.'
    },
    rol_guia: {
      titulo: 'rol_guia — Guía / Baquiano Certificado',
      login: 'usr_guia_carlos',
      puede: 'Crear/curar Rutas Fijas y Dinámicas + Secuencias XOR; reportar Incidencias (solo en "Reportada"); canjear Credenciales asignadas; consultar Guías CC-05, Hitos, RA, CC-09, REP-01, REP-03 y REP-04.',
      bloquea: '403 al crear/alterar Hitos/Vías/RA, leer PRORROGA/VISITANTE/INSTITUCION/USUARIO.correo o consultar REP-02 y REP-05.'
    },
    rol_comercio: {
      titulo: 'rol_comercio — Comercio Aliado',
      login: 'usr_comercio_cacao',
      puede: 'Crear/editar/eliminar sus Servicios Comerciales (código autogenerado por secuencia); crear/eliminar Experiencias Promocionales; canjear Pases de su comercio; leer Hitos, Rutas, Paradas, REP-03 y REP-05.',
      bloquea: '403 al leer/escribir Anclajes RA, Vías, Incidencias, Prórrogas, Evaluaciones, Visitantes o Reportes REP-01, REP-02 y REP-04.'
    },
    rol_visitante: {
      titulo: 'rol_visitante — Turista / Visitante del Portal',
      login: 'usr_visitante_portal',
      puede: 'Explorar Mapa/Hitos/RA/Servicios; crear Rutas Dinámicas; emitir/cancelar Pases (CRUD-06); reportar Incidencias; publicar Evaluaciones (sujetas a RL-D05); consultar REP-01, REP-03 y REP-04.',
      bloquea: '403 al leer PRORROGA, VISITANTE, INSTITUCION o correo privado de usuarios, crear Rutas Fijas/Hitos/RA/Experiencias o consultar REP-02 y REP-05.'
    },
    rol_anonimo: {
      titulo: 'rol_anonimo — Usuario Público antes de Iniciar Sesión',
      login: 'Sin cuenta LOGIN (mínimo privilegio absoluto)',
      puede: 'Ejecutar fn_autenticar_actor (login) y sp_registrar_visitante (autoregistro 7A en Módulo C).',
      bloquea: '403 (permission denied) sobre TODAS las tablas, catálogos operacionales y reportes hasta iniciar sesión.'
    }
  },

  render() {
    const el = document.getElementById('rbacBanner');
    if (!el) return;
    const role = ApiClient.getRole();
    const info = this.PERFILES[role] || this.PERFILES.rol_admin_bd;
    const modCSesion = window.ModuloCView && window.ModuloCView.sesion
      ? `<span class="badge-op info">Sesión Módulo C activa: ${window.ModuloCView.sesion.actor.nombre_mostrar} (${window.ModuloCView.sesion.actor.rol_bd})</span>`
      : '';

    el.innerHTML = `
      <div class="rbac-banner-header">
        <div>
          <strong>Seguridad PostgreSQL Activa:</strong> <code>SET LOCAL ROLE ${role}</code>
          <span style="color:var(--muted);">(${info.titulo} • Cuenta LOGIN: <code>${info.login}</code>)</span>
          ${modCSesion}
        </div>
        <button id="btnToggleRbacBanner" class="btn-outline" style="padding:3px 10px;font-size:0.76rem;">
          ${this.collapsed ? 'Mostrar matriz de permisos' : 'Ocultar detalle'}
        </button>
      </div>
      ${this.collapsed ? '' : `
      <div class="rbac-cols">
        <div class="rbac-box allow">
          <strong style="color:var(--ok);">✓ Permitido en PostgreSQL:</strong> ${info.puede}
        </div>
        <div class="rbac-box deny">
          <strong style="color:var(--err);">✕ Bloqueado en PostgreSQL (HTTP 403):</strong> ${info.bloquea}
        </div>
      </div>`}
    `;

    const btn = document.getElementById('btnToggleRbacBanner');
    if (btn) {
      btn.onclick = () => {
        this.collapsed = !this.collapsed;
        this.render();
      };
    }
  }
};
