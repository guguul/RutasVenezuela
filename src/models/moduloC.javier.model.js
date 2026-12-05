/**
 * CAPA MODELO (MVC) — Módulo C: Actores 7A, Credenciales Digitales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 */
const { pool, withTransaction, queryWithRole } = require('../config/db');

const ACTOR_SORT_WHITELIST = {
  id_usuario: 'u.id_usuario',
  email: 'u.email',
  tipo_usuario: 'u.tipo_usuario',
  fecha_registro: 'u.fecha_registro'
};

async function listarUsuarios({ q = '', tipo_usuario = '', page = 1, limit = 8, sortBy = 'id_usuario', sortDir = 'ASC' }) {
  const safeSort = ACTOR_SORT_WHITELIST[sortBy] || 'u.id_usuario';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const offset = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));

  const sql = `
    SELECT u.id_usuario, u.email, u.telefono, u.fecha_registro, u.tipo_usuario,
           COALESCE(v.nombre_completo, ca.razon_social, inst.denominacion_ente, g.nro_rtn) AS perfil_resumen,
           g.nro_rtn, g.anos_experiencia, g.tarifa_horaria_bs, g.zona_asignada,
           ca.rif_comercio, ca.categoria_comercial, ca.aforo_maximo,
           inst.rif_institucional, inst.nivel_territorial,
           COUNT(*) OVER() AS total_registros
      FROM USUARIO u
      LEFT JOIN VISITANTE v ON v.id_usuario = u.id_usuario
      LEFT JOIN GUIA g ON g.id_usuario = u.id_usuario
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = u.id_usuario
      LEFT JOIN INSTITUCION inst ON inst.id_usuario = u.id_usuario
     WHERE ($1 = '' OR LOWER(u.email) LIKE LOWER('%' || $1 || '%')
                   OR LOWER(COALESCE(v.nombre_completo, ca.razon_social, inst.denominacion_ente, g.nro_rtn, '')) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR u.tipo_usuario = $2)
     ORDER BY ${safeSort} ${safeDir}
     LIMIT $3 OFFSET $4;
  `;
  const { rows } = await pool.query(sql, [q.trim(), tipo_usuario.trim(), Number(limit), offset]);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: Number(limit) };
}

async function registrarVisitante(payload, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_registrar_visitante($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        payload.email, payload.telefono || null, payload.cedula_pasaporte,
        payload.nombre_completo, payload.pais_origen, payload.idioma_principal,
        payload.grupo_sanguineo || null, payload.accesibilidad_motriz || 'Ninguna'
      ]
    );
    return { created: true };
  }, pgRole);
}

async function registrarGuia(payload, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_registrar_guia($1,$2,$3,$4,$5,$6,$7)`,
      [
        payload.email, payload.telefono || null, payload.nro_rtn,
        payload.codigo_licencia, Number(payload.anos_experiencia || 0),
        payload.tarifa_horaria_bs, payload.zona_asignada
      ]
    );
    return { created: true };
  }, pgRole);
}

async function registrarComercio(payload, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_registrar_comercio($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [
        payload.email, payload.telefono || null, payload.rif_comercio,
        payload.razon_social, payload.categoria_comercial, Number(payload.aforo_maximo),
        payload.permiso_sanitario, payload.horario_operativo, payload.cuenta_bancaria || null
      ]
    );
    return { created: true };
  }, pgRole);
}

async function registrarInstitucion(payload, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_registrar_institucion($1,$2,$3,$4,$5,$6,$7,$8)`,
      [
        payload.email, payload.telefono || null, payload.rif_institucional,
        payload.denominacion_ente, payload.nivel_territorial,
        payload.funcionario_enlace, payload.cargo_funcionario, payload.gaceta_decreto
      ]
    );
    return { created: true };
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
  listarUsuarios,
  registrarVisitante,
  registrarGuia,
  registrarComercio,
  registrarInstitucion,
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
