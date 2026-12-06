/**
 * CAPA MODELO (MVC) — Módulo C: Actores 7A, Credenciales Digitales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 */
const { pool, withTransaction, queryWithRole } = require('../config/db');

// Convierte '' o undefined en NULL para que PostgreSQL aplique sus valores por defecto.
const valor = (x) => (x === undefined || x === null || x === '' ? null : x);

// Acepta una lista ['Español', 'Inglés'] o un texto 'Español, Inglés'.
const lista = (x) => {
  if (Array.isArray(x)) return x;
  return String(x || '').split(',').map((s) => s.trim()).filter(Boolean);
};

// ----------------------------------------------------------------------------
// SESIÓN: inicio de sesión de los actores con fn_autenticar_actor.
// Antes del login la aplicación opera con rol_anonimo, que solo puede
// autenticarse y registrar visitantes. withTransaction de db.js acepta solo los
// roles de los actores, por eso aquí se abre la transacción a mano.
// ----------------------------------------------------------------------------
async function comoAnonimo(callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SET LOCAL ROLE rol_anonimo');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Devuelve { id_usuario, tipo_usuario, nombre_mostrar, email, rol_bd } o null
// si el identificador o la contraseña no coinciden (o la cuenta no está activa).
async function autenticarActor({ tipo_actor, identificador, identificador2, clave }) {
  return comoAnonimo(async (client) => {
    const { rows } = await client.query(
      'SELECT * FROM fn_autenticar_actor($1, $2, $3, $4)',
      [tipo_actor, identificador, valor(identificador2), clave]
    );
    return rows[0] || null;
  });
}

// ----------------------------------------------------------------------------
// CRUD-05: Padrón de actores (USUARIO y sus subclases, Opción 7A).
// Cada operación corre con el rol de PostgreSQL de quien la pide, así los
// privilegios de 08_seguridad_rbac_e_indices.sql deciden qué puede hacer.
// ----------------------------------------------------------------------------
const ACTOR_SORT_WHITELIST = {
  id_usuario: 'u.id_usuario',
  nombre: 'nombre',
  tipo_usuario: 'u.tipo_usuario',
  email: 'u.email',
  estado_cuenta: 'u.estado_cuenta',
  fecha_registro: 'u.fecha_registro'
};

const SUBCLASE = {
  Visitante: 'VISITANTE',
  Guia: 'GUIA',
  Comercio: 'COMERCIO_ALIADO',
  Institucion: 'INSTITUCION'
};

// Listado con búsqueda (correo, nombre o identificador), filtros por tipo y
// estado, orden por columna y paginado.
async function listarUsuarios({ q = '', tipo_usuario = '', estado_cuenta = '', page = 1, limit = 8, sortBy = 'id_usuario', sortDir = 'ASC' }, pgRole) {
  const safeSort = ACTOR_SORT_WHITELIST[sortBy] || 'u.id_usuario';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 8));
  const safePage = Math.max(1, Number(page) || 1);
  const offset = (safePage - 1) * safeLimit;

  const sql = `
    SELECT u.id_usuario, u.tipo_usuario,
           COALESCE(v.nombre_completo, g.nombre_completo, ca.razon_social, i.denominacion_oficial) AS nombre,
           COALESCE(v.tipo_doc || ' ' || v.num_doc, g.nro_rtn, ca.rif_comercio, i.rif_institucion) AS identificador,
           u.email, u.estado_cuenta, u.fecha_registro,
           COUNT(*) OVER() AS total_registros
      FROM USUARIO u
      LEFT JOIN VISITANTE v        ON v.id_usuario = u.id_usuario
      LEFT JOIN GUIA g             ON g.id_usuario = u.id_usuario
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = u.id_usuario
      LEFT JOIN INSTITUCION i      ON i.id_usuario = u.id_usuario
     WHERE ($1 = '' OR LOWER(u.email) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(COALESCE(v.nombre_completo, g.nombre_completo, ca.razon_social, i.denominacion_oficial))
                       LIKE LOWER('%' || $1 || '%')
                    OR LOWER(COALESCE(v.num_doc, g.nro_rtn, ca.rif_comercio, i.rif_institucion))
                       LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR u.tipo_usuario = $2)
       AND ($3 = '' OR u.estado_cuenta = $3)
     ORDER BY ${safeSort} ${safeDir}, u.id_usuario
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await queryWithRole(
    sql,
    [String(q).trim(), String(tipo_usuario).trim(), String(estado_cuenta).trim(), safeLimit, offset],
    pgRole
  );
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: safePage, limit: safeLimit };
}

// Ficha de un actor: datos de USUARIO (sin clave_hash), su subclase y, si es
// guía, sus idiomas y especialidades. null si no existe.
async function obtenerUsuario(id_usuario, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id_usuario, email, fecha_registro, estado_cuenta, tipo_usuario
         FROM USUARIO WHERE id_usuario = $1`,
      [Number(id_usuario)]
    );
    if (!rows.length) return null;
    const usuario = rows[0];

    const perfil = await client.query(
      `SELECT * FROM ${SUBCLASE[usuario.tipo_usuario]} WHERE id_usuario = $1`,
      [usuario.id_usuario]
    );
    usuario.perfil = perfil.rows[0] || null;

    if (usuario.tipo_usuario === 'Guia') {
      const idiomas = await client.query(
        'SELECT idioma FROM GUIA_IDIOMA WHERE id_usuario = $1 ORDER BY idioma', [usuario.id_usuario]
      );
      const especialidades = await client.query(
        'SELECT especialidad FROM GUIA_ESPECIALIDAD WHERE id_usuario = $1 ORDER BY especialidad', [usuario.id_usuario]
      );
      usuario.idiomas = idiomas.rows.map((r) => r.idioma);
      usuario.especialidades = especialidades.rows.map((r) => r.especialidad);
    }
    return usuario;
  }, pgRole, true);
}

// Alta de visitante: el propio visitante se registra antes de iniciar sesión,
// por eso corre con rol_anonimo (sp_registrar_visitante es SECURITY DEFINER).
async function registrarVisitante(p) {
  return comoAnonimo(async (client) => {
    const { rows } = await client.query(
      'CALL sp_registrar_visitante($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL)',
      [
        p.email, p.clave, p.tipo_doc, p.num_doc, p.nombres, p.apellidos, p.pais_origen,
        p.idioma_nativo, p.telefono_emergencia, valor(p.grupo_sanguineo), valor(p.necesidad_accesibilidad) || 'Ninguna'
      ]
    );
    return { id_usuario: Number(rows[0].p_id_usuario) };
  });
}

// Guías, comercios e instituciones los registra el administrador.
async function registrarGuia(p, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'CALL sp_registrar_guia($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NULL)',
      [
        p.email, p.clave, p.nombre_completo, p.nro_rtn, p.cod_licencia, p.acreditacion_oficial,
        Number(p.anos_trayectoria || 0), p.tarifa_horaria, p.zona_asignada,
        lista(p.idiomas), lista(p.especialidades)
      ]
    );
    return { id_usuario: Number(rows[0].p_id_usuario) };
  }, pgRole);
}

async function registrarComercio(p, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'CALL sp_registrar_comercio($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NULL)',
      [
        p.email, p.clave, p.rif_comercio, p.razon_social, p.categoria_comercial, Number(p.aforo_max),
        p.num_permiso_sanitario, p.hora_apertura, p.hora_cierre, p.cod_estado, p.nombre_mun, p.nombre_par,
        valor(p.cuenta_bancaria)
      ]
    );
    return { id_usuario: Number(rows[0].p_id_usuario) };
  }, pgRole);
}

async function registrarInstitucion(p, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'CALL sp_registrar_institucion($1, $2, $3, $4, $5, $6, $7, NULL)',
      [
        p.email, p.clave, p.rif_institucion, p.denominacion_oficial, p.nivel_competencia,
        p.funcionario_enlace, p.decreto_adscripcion
      ]
    );
    return { id_usuario: Number(rows[0].p_id_usuario) };
  }, pgRole);
}

// Modificación de datos de contacto y de perfil. Solo cambia los campos que
// llegan; los identificadores (documento, RTN, RIF) no se modifican.
async function actualizarUsuario(id_usuario, p, pgRole) {
  return withTransaction(async (client) => {
    const id = Number(id_usuario);
    const { rows } = await client.query(
      'UPDATE USUARIO SET email = COALESCE($2, email) WHERE id_usuario = $1 RETURNING tipo_usuario',
      [id, valor(p.email)]
    );
    if (!rows.length) return null;
    const tipo = rows[0].tipo_usuario;

    if (tipo === 'Visitante') {
      await client.query(
        `UPDATE VISITANTE
            SET pais_origen = COALESCE($2, pais_origen),
                idioma_nativo = COALESCE($3, idioma_nativo),
                telefono_emergencia = COALESCE($4, telefono_emergencia),
                grupo_sanguineo = COALESCE($5, grupo_sanguineo),
                necesidad_accesibilidad = COALESCE($6, necesidad_accesibilidad)
          WHERE id_usuario = $1`,
        [id, valor(p.pais_origen), valor(p.idioma_nativo), valor(p.telefono_emergencia),
         valor(p.grupo_sanguineo), valor(p.necesidad_accesibilidad)]
      );
    } else if (tipo === 'Guia') {
      await client.query(
        `UPDATE GUIA
            SET acreditacion_oficial = COALESCE($2, acreditacion_oficial),
                anos_trayectoria = COALESCE($3, anos_trayectoria),
                tarifa_horaria = COALESCE($4, tarifa_horaria),
                zona_asignada = COALESCE($5, zona_asignada)
          WHERE id_usuario = $1`,
        [id, valor(p.acreditacion_oficial), valor(p.anos_trayectoria), valor(p.tarifa_horaria), valor(p.zona_asignada)]
      );
    } else if (tipo === 'Comercio') {
      await client.query(
        `UPDATE COMERCIO_ALIADO
            SET categoria_comercial = COALESCE($2, categoria_comercial),
                aforo_max = COALESCE($3, aforo_max),
                num_permiso_sanitario = COALESCE($4, num_permiso_sanitario),
                hora_apertura = COALESCE($5, hora_apertura),
                hora_cierre = COALESCE($6, hora_cierre),
                cuenta_bancaria = COALESCE($7, cuenta_bancaria)
          WHERE id_usuario = $1`,
        [id, valor(p.categoria_comercial), valor(p.aforo_max), valor(p.num_permiso_sanitario),
         valor(p.hora_apertura), valor(p.hora_cierre), valor(p.cuenta_bancaria)]
      );
    } else {
      await client.query(
        `UPDATE INSTITUCION
            SET nivel_competencia = COALESCE($2, nivel_competencia),
                funcionario_enlace = COALESCE($3, funcionario_enlace),
                decreto_adscripcion = COALESCE($4, decreto_adscripcion)
          WHERE id_usuario = $1`,
        [id, valor(p.nivel_competencia), valor(p.funcionario_enlace), valor(p.decreto_adscripcion)]
      );
    }
    return { id_usuario: id, tipo_usuario: tipo };
  }, pgRole);
}

// Activa, suspende o da de baja (Inactiva) una cuenta. No borra nada: el
// historial de pases del actor se conserva.
async function cambiarEstadoCuenta(id_usuario, estado_cuenta, pgRole) {
  return withTransaction(async (client) => {
    await client.query('CALL sp_cambiar_estado_cuenta($1, $2)', [Number(id_usuario), estado_cuenta]);
    return { id_usuario: Number(id_usuario), estado_cuenta };
  }, pgRole);
}

async function cambiarClave(id_usuario, clave_actual, clave_nueva, pgRole) {
  return withTransaction(async (client) => {
    await client.query('CALL sp_cambiar_clave($1, $2, $3)', [Number(id_usuario), clave_actual, clave_nueva]);
    return { id_usuario: Number(id_usuario) };
  }, pgRole);
}

async function listarDirectorioGuiasCC05() {
  const sql = `
    SELECT u.id_usuario, g.nro_rtn, g.codigo_licencia, g.zona_asignada,
           g.anos_experiencia, g.tarifa_horaria_bs, u.email, u.telefono,
           DENSE_RANK() OVER (ORDER BY g.anos_experiencia DESC, g.tarifa_horaria_bs ASC) AS ranking_guia
      FROM GUIA g
      JOIN USUARIO u ON u.id_usuario = g.id_usuario
     ORDER BY ranking_guia;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function listarCredenciales() {
  const sql = `
    SELECT c.*, u.email, u.tipo_usuario
      FROM CREDENCIAL_ACCESO c
      JOIN USUARIO u ON u.id_usuario = c.id_usuario
     ORDER BY c.id_credencial DESC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function emitirCredencial(payload, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_emitir_credencial($1, $2)`,
      [Number(payload.id_usuario), payload.token_hash_sha256]
    );
    return { issued: true };
  }, pgRole);
}

async function revocarCredencial(id_credencial, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(`CALL sp_revocar_credencial($1)`, [Number(id_credencial)]);
    return { revoked: true };
  }, pgRole);
}

async function verificarCredencialCC06(token_sha256) {
  const { rows } = await pool.query(
    `SELECT * FROM fn_verificar_credencial_vigente($1)`,
    [token_sha256]
  );
  return rows[0] || null;
}

async function listarServicios() {
  const sql = `
    SELECT sc.*, ca.razon_social, ca.rif_comercio
      FROM SERVICIO_COMERCIAL sc
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = sc.id_usuario_comercio
     ORDER BY sc.id_servicio DESC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function crearServicio(payload, pgRole = 'rol_comercio') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO SERVICIO_COMERCIAL
       (id_usuario_comercio, nombre_servicio, descripcion, precio_referencial_bs, descuento_pct_con_pase)
       VALUES ($1,$2,$3,$4,$5) RETURNING *`,
      [
        Number(payload.id_usuario_comercio),
        payload.nombre_servicio,
        payload.descripcion || null,
        payload.precio_referencial_bs,
        payload.descuento_pct_con_pase || 0
      ]
    );
    return rows[0];
  }, pgRole);
}

async function eliminarServicio(id_servicio, pgRole = 'rol_comercio') {
  return withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `DELETE FROM SERVICIO_COMERCIAL WHERE id_servicio = $1`,
      [Number(id_servicio)]
    );
    return rowCount > 0;
  }, pgRole);
}

async function obtenerReporteREP02(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep02_redencion_credenciales`, [], pgRole);
  return rows;
}

async function obtenerReporteREP05(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep05_monitoreo_comercios_y_servicios`, [], pgRole);
  return rows;
}

module.exports = {
  autenticarActor,
  listarUsuarios,
  obtenerUsuario,
  registrarVisitante,
  registrarGuia,
  registrarComercio,
  registrarInstitucion,
  actualizarUsuario,
  cambiarEstadoCuenta,
  cambiarClave,
  listarDirectorioGuiasCC05,
  listarCredenciales,
  emitirCredencial,
  revocarCredencial,
  verificarCredencialCC06,
  listarServicios,
  crearServicio,
  eliminarServicio,
  obtenerReporteREP02,
  obtenerReporteREP05
};
