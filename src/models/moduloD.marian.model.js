/**
 * CAPA MODELO (MVC) — Módulo D: Experiencias, Incidencias, Prórrogas y Evaluaciones
 * Responsable / Autor: Marian Reverol (INFO-02012 — UCAB)
 */
const { pool, withTransaction, queryWithRole } = require('../config/db');

const INCIDENCIA_SORT_WHITELIST = {
  num_reporte: 'i.num_reporte',
  fecha_deteccion: 'i.fecha_deteccion',
  fecha_est_resolucion: 'i.fecha_est_resolucion',
  nivel_severidad: 'i.nivel_severidad',
  estado_incidencia: 'i.estado_incidencia'
};

async function listarIncidencias({ q = '', estado = '', severidad = '', page = 1, limit = 8, sortBy = 'fecha_est_resolucion', sortDir = 'ASC' }) {
  const safeSort = INCIDENCIA_SORT_WHITELIST[sortBy] || 'i.fecha_est_resolucion';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const offset = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));

  const sql = `
    SELECT i.*, COALESCE(v.nombre_via, h.nombre) AS elemento_afectado,
           CASE WHEN i.id_via IS NOT NULL THEN 'Vía' ELSE 'Hito' END AS tipo_afectado,
           u.email AS email_reportante, u.tipo_usuario AS rol_reportante,
           COUNT(pr.num_prorroga) AS total_prorrogas,
           COUNT(*) OVER() AS total_registros
      FROM INCIDENCIA i
      JOIN USUARIO u ON u.id_usuario = i.id_usuario_reportante
      LEFT JOIN VIA v ON v.id_via = i.id_via
      LEFT JOIN HITO h ON h.id_hito = i.id_hito
      LEFT JOIN PRORROGA pr ON pr.num_reporte = i.num_reporte
     WHERE ($1 = '' OR LOWER(i.num_reporte) LIKE LOWER('%' || $1 || '%') OR LOWER(i.narrativa) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR i.estado_incidencia = $2)
       AND ($3 = '' OR i.nivel_severidad = $3)
     GROUP BY i.num_reporte, v.nombre_via, h.nombre, u.email, u.tipo_usuario
     ORDER BY ${safeSort} ${safeDir}
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await pool.query(sql, [q.trim(), estado.trim(), severidad.trim(), Number(limit), offset]);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: Number(limit) };
}

async function crearIncidencia(payload, pgRole = 'rol_visitante') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO INCIDENCIA
       (num_reporte, fecha_est_resolucion, narrativa, estado_incidencia, nivel_severidad, id_usuario_reportante, id_via, id_hito)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        payload.num_reporte,
        payload.fecha_est_resolucion,
        payload.narrativa,
        payload.estado_incidencia || 'Reportada',
        payload.nivel_severidad,
        Number(payload.id_usuario_reportante),
        payload.id_via ? Number(payload.id_via) : null,
        payload.id_hito ? Number(payload.id_hito) : null
      ]
    );
    return rows[0];
  }, pgRole);
}

async function listarProrrogas(num_reporte) {
  const { rows } = await pool.query(
    `SELECT * FROM PRORROGA WHERE num_reporte = $1 ORDER BY num_prorroga ASC`,
    [num_reporte]
  );
  return rows;
}

async function solicitarProrroga(payload, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_solicitar_prorroga_incidencia($1, $2::DATE, $3)`,
      [payload.num_reporte, payload.nueva_fecha_resol, payload.justificacion]
    );
    return { created: true };
  }, pgRole);
}

async function cerrarIncidenciaInstitucional(num_reporte, id_usuario_ente, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_cerrar_incidencia_institucional($1, $2)`,
      [num_reporte, Number(id_usuario_ente)]
    );
    return { closed: true };
  }, pgRole);
}

// CRUD-07: EXPERIENCIA_PROMOCIONAL con Clave Compuesta {titulo_exp, fecha_activacion}
async function listarExperiencias() {
  const sql = `
    SELECT ep.*, ca.razon_social, r.nombre_ruta
      FROM EXPERIENCIA_PROMOCIONAL ep
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
      JOIN RUTA r ON r.id_ruta = ep.id_ruta
     ORDER BY ep.fecha_activacion DESC, ep.titulo_exp ASC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function crearExperiencia(payload, pgRole = 'rol_comercio') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO EXPERIENCIA_PROMOCIONAL
       (titulo_exp, fecha_activacion, descripcion, codigo_promocional, precio_consolidado_bs,
        porcentaje_descuento, cupo_maximo, fecha_vencimiento, id_usuario_comercio, id_ruta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        payload.titulo_exp,
        payload.fecha_activacion,
        payload.descripcion,
        payload.codigo_promocional,
        payload.precio_consolidado_bs,
        payload.porcentaje_descuento,
        Number(payload.cupo_maximo),
        payload.fecha_vencimiento,
        Number(payload.id_usuario_comercio),
        Number(payload.id_ruta)
      ]
    );
    return rows[0];
  }, pgRole);
}

async function eliminarExperiencia(titulo_exp, fecha_activacion, pgRole = 'rol_comercio') {
  return withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `DELETE FROM EXPERIENCIA_PROMOCIONAL WHERE titulo_exp = $1 AND fecha_activacion = $2::DATE`,
      [titulo_exp, fecha_activacion]
    );
    return rowCount > 0;
  }, pgRole);
}

async function listarExperienciasCC07() {
  const sql = `
    SELECT ep.codigo_promocional, ep.titulo_exp, ep.fecha_activacion, ca.razon_social,
           sc.nombre_servicio, sc.precio_referencial_bs, sc.descuento_pct_con_pase,
           ROUND(sc.precio_referencial_bs * (1 - sc.descuento_pct_con_pase / 100.0), 2) AS precio_final_pase_bs
      FROM EXPERIENCIA_PROMOCIONAL ep
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
      JOIN SERVICIO_COMERCIAL sc ON sc.id_usuario_comercio = ca.id_usuario
     WHERE CURRENT_DATE BETWEEN ep.fecha_activacion AND ep.fecha_vencimiento
     ORDER BY ep.codigo_promocional, precio_final_pase_bs ASC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

// CRUD-09: EVALUACION (con exclusión XOR ruta vs hito y control antifraude RL-D05)
async function listarEvaluaciones() {
  const sql = `
    SELECT ev.*, v.nombre_completo AS visitante,
           COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre) AS destino
      FROM EVALUACION ev
      JOIN VISITANTE v ON v.id_usuario = ev.id_usuario_visitante
      LEFT JOIN RUTA r ON r.id_ruta = ev.id_ruta
      LEFT JOIN HITO h ON h.id_hito = ev.id_hito
     ORDER BY ev.codigo_resena DESC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function crearEvaluacion(payload, pgRole = 'rol_visitante') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO EVALUACION
       (calificacion, seguridad_percibida, opinion, marca_verificada, id_usuario_visitante, id_ruta, id_hito)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        Number(payload.calificacion),
        Number(payload.seguridad_percibida),
        payload.opinion || null,
        Boolean(payload.marca_verificada),
        Number(payload.id_usuario_visitante),
        payload.id_ruta ? Number(payload.id_ruta) : null,
        payload.id_hito ? Number(payload.id_hito) : null
      ]
    );
    return rows[0];
  }, pgRole);
}

async function listarEvaluacionesCC08() {
  const sql = `
    SELECT COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre) AS destino_evaluado,
           COUNT(*) AS total_resenas_verificadas,
           ROUND(AVG(ev.calificacion), 2) AS promedio_estrellas,
           ROUND(AVG(ev.seguridad_percibida), 2) AS promedio_seguridad
      FROM EVALUACION ev
      LEFT JOIN RUTA r ON r.id_ruta = ev.id_ruta
      LEFT JOIN HITO h ON h.id_hito = ev.id_hito
     WHERE ev.marca_verificada = TRUE
     GROUP BY COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre)
     ORDER BY promedio_estrellas DESC, promedio_seguridad DESC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function obtenerResumenReputacion(tipo_objeto, id_objeto) {
  const { rows } = await pool.query(
    `SELECT * FROM fn_resumen_reputacion_destino($1, $2)`,
    [tipo_objeto, Number(id_objeto)]
  );
  return rows[0] || null;
}

async function obtenerReporteREP03(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep03_rendimiento_experiencias`, [], pgRole);
  return rows;
}

async function obtenerReporteREP04(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep04_semaforo_incidencias`, [], pgRole);
  return rows;
}

module.exports = {
  listarIncidencias,
  crearIncidencia,
  listarProrrogas,
  solicitarProrroga,
  cerrarIncidenciaInstitucional,
  listarExperiencias,
  crearExperiencia,
  eliminarExperiencia,
  listarExperienciasCC07,
  listarEvaluaciones,
  crearEvaluacion,
  listarEvaluacionesCC08,
  obtenerResumenReputacion,
  obtenerReporteREP03,
  obtenerReporteREP04
};
