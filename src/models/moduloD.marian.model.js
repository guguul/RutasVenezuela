// Modelo del Modulo D - Marian Reverol
// Maneja incidencias, prorrogas, experiencias promocionales y evaluaciones

const { pool, withTransaction, queryWithRole } = require('../config/db');

// Columnas permitidas para ordenar la tabla de incidencias sin riesgo de inyeccion
const ordenPermitido = {
  num_reporte: 'i.num_reporte',
  fecha_deteccion: 'i.fecha_deteccion',
  fecha_est_resolucion: 'i.fecha_est_resolucion',
  nivel_severidad: 'i.nivel_severidad',
  estado_incidencia: 'i.estado_incidencia'
};

async function listarIncidencias({
  q = '',
  estado = '',
  severidad = '',
  page = 1,
  limit = 8,
  sortBy = 'fecha_est_resolucion',
  sortDir = 'ASC'
}, pgRole = null) {
  const columnaOrden = ordenPermitido[sortBy] || 'i.fecha_est_resolucion';
  const direccion = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const desplazamiento = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));
  const sinPii = pgRole === 'rol_guia' || pgRole === 'rol_visitante';

  const consulta = sinPii
    ? `
    SELECT i.*, COALESCE(v.nombre_via, h.nombre) AS elemento_afectado,
           CASE WHEN i.id_via IS NOT NULL THEN 'Vía' ELSE 'Hito' END AS tipo_afectado,
           'Restringido (RBAC)'::TEXT AS email_reportante, u.tipo_usuario AS rol_reportante,
           NULL::BIGINT AS total_prorrogas,
           COUNT(*) OVER() AS total_registros
      FROM INCIDENCIA i
      JOIN USUARIO u ON u.id_usuario = i.id_usuario_reportante
      LEFT JOIN VIA v ON v.id_via = i.id_via
      LEFT JOIN HITO h ON h.id_hito = i.id_hito
     WHERE ($1 = '' OR LOWER(i.num_reporte) LIKE LOWER('%' || $1 || '%') OR LOWER(i.narrativa) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR i.estado_incidencia = $2)
       AND ($3 = '' OR i.nivel_severidad = $3)
     ORDER BY ${columnaOrden} ${direccion}
     LIMIT $4 OFFSET $5;
  `
    : `
    SELECT i.*, COALESCE(v.nombre_via, h.nombre) AS elemento_afectado,
           CASE WHEN i.id_via IS NOT NULL THEN 'Vía' ELSE 'Hito' END AS tipo_afectado,
           u.correo AS email_reportante, u.tipo_usuario AS rol_reportante,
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
     GROUP BY i.num_reporte, v.nombre_via, h.nombre, u.correo, u.tipo_usuario
     ORDER BY ${columnaOrden} ${direccion}
     LIMIT $4 OFFSET $5;
  `;

  const { rows: filas } = await queryWithRole(consulta, [
    q.trim(),
    estado.trim(),
    severidad.trim(),
    Number(limit),
    desplazamiento
  ], pgRole);
  const totalRegistros = filas.length ? Number(filas[0].total_registros) : 0;

  return {
    data: filas,
    total: totalRegistros,
    page: Number(page),
    limit: Number(limit)
  };
}

async function crearIncidencia(datos, pgRole = 'rol_visitante') {
  return withTransaction(async (conexion) => {
    const { rows: filas } = await conexion.query(
      `INSERT INTO INCIDENCIA
       (num_reporte, fecha_est_resolucion, narrativa, estado_incidencia, nivel_severidad, id_usuario_reportante, id_via, id_hito)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [
        datos.num_reporte,
        datos.fecha_est_resolucion,
        datos.narrativa,
        datos.estado_incidencia || 'Reportada',
        datos.nivel_severidad,
        Number(datos.id_usuario_reportante),
        datos.id_via ? Number(datos.id_via) : null,
        datos.id_hito ? Number(datos.id_hito) : null
      ]
    );
    return filas[0];
  }, pgRole);
}

async function listarProrrogas(numReporte, pgRole = null) {
  const { rows: filas } = await queryWithRole(
    `SELECT * FROM PRORROGA WHERE num_reporte = $1 ORDER BY num_prorroga ASC`,
    [numReporte],
    pgRole
  );
  return filas;
}

// Llama al procedimiento que calcula el correlativo y valida la prorroga
async function solicitarProrroga(datos, pgRole = 'rol_institucion') {
  return withTransaction(async (conexion) => {
    await conexion.query(
      `CALL sp_solicitar_prorroga_incidencia($1, $2::DATE, $3)`,
      [datos.num_reporte, datos.nueva_fecha_resol, datos.justificacion]
    );
    return { created: true };
  }, pgRole);
}

async function cerrarIncidenciaInstitucional(numReporte, idEnte, pgRole = 'rol_institucion') {
  return withTransaction(async (conexion) => {
    await conexion.query(
      `CALL sp_cerrar_incidencia_institucional($1, $2)`,
      [numReporte, Number(idEnte)]
    );
    return { closed: true };
  }, pgRole);
}

// CRUD-07: experiencias promocionales (PK compuesta titulo_exp + fecha_activacion)
async function listarExperiencias(pgRole = null) {
  const consulta = `
    SELECT ep.*, ca.razon_social, r.nombre_ruta
      FROM EXPERIENCIA_PROMOCIONAL ep
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
      JOIN RUTA r ON r.id_ruta = ep.id_ruta
     ORDER BY ep.fecha_activacion DESC, ep.titulo_exp ASC;
  `;
  const { rows: filas } = await queryWithRole(consulta, [], pgRole);
  return filas;
}

async function crearExperiencia(datos, pgRole = 'rol_comercio') {
  return withTransaction(async (conexion) => {
    const { rows: filas } = await conexion.query(
      `INSERT INTO EXPERIENCIA_PROMOCIONAL
       (titulo_exp, fecha_activacion, descripcion, codigo_promocional, precio_consolidado_bs,
        porcentaje_descuento, cupo_maximo, fecha_vencimiento, id_usuario_comercio, id_ruta)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [
        datos.titulo_exp,
        datos.fecha_activacion,
        datos.descripcion,
        datos.codigo_promocional,
        datos.precio_consolidado_bs,
        datos.porcentaje_descuento,
        Number(datos.cupo_maximo),
        datos.fecha_vencimiento,
        Number(datos.id_usuario_comercio),
        Number(datos.id_ruta)
      ]
    );
    return filas[0];
  }, pgRole);
}

async function eliminarExperiencia(titulo, fechaAct, pgRole = 'rol_comercio') {
  return withTransaction(async (conexion) => {
    const { rowCount: eliminados } = await conexion.query(
      `DELETE FROM EXPERIENCIA_PROMOCIONAL WHERE titulo_exp = $1 AND fecha_activacion = $2::DATE`,
      [titulo, fechaAct]
    );
    return eliminados > 0;
  }, pgRole);
}

async function listarExperienciasCC07(pgRole = null) {
  const consulta = `
    SELECT ep.codigo_promocional, ep.titulo_exp, ep.fecha_activacion, ca.razon_social,
           sc.nombre_servicio, sc.precio_servicio AS precio_referencial_bs, sc.descuento_pct_con_pase,
           ROUND(sc.precio_servicio * (1 - sc.descuento_pct_con_pase / 100.0), 2) AS precio_final_pase_bs
      FROM EXPERIENCIA_PROMOCIONAL ep
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = ep.id_usuario_comercio
      JOIN SERVICIO_COMERCIAL sc ON sc.id_usuario_comercio = ca.id_usuario
     WHERE CURRENT_DATE BETWEEN ep.fecha_activacion AND ep.fecha_vencimiento
     ORDER BY ep.codigo_promocional, precio_final_pase_bs ASC;
  `;
  const { rows: filas } = await queryWithRole(consulta, [], pgRole);
  return filas;
}

// CRUD-09: evaluaciones de rutas o hitos
async function listarEvaluaciones(pgRole = null) {
  const anonimizarVisitante = pgRole === 'rol_guia' || pgRole === 'rol_visitante';
  const consulta = anonimizarVisitante
    ? `
    SELECT ev.*, ('Visitante #' || ev.id_usuario_visitante) AS visitante,
           COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre) AS destino
      FROM EVALUACION ev
      LEFT JOIN RUTA r ON r.id_ruta = ev.id_ruta
      LEFT JOIN HITO h ON h.id_hito = ev.id_hito
     ORDER BY ev.codigo_resena DESC;
  `
    : `
    SELECT ev.*, v.nombres || ' ' || v.apellidos AS visitante,
           COALESCE('Ruta: ' || r.nombre_ruta, 'Hito: ' || h.nombre) AS destino
      FROM EVALUACION ev
      JOIN VISITANTE v ON v.id_usuario = ev.id_usuario_visitante
      LEFT JOIN RUTA r ON r.id_ruta = ev.id_ruta
      LEFT JOIN HITO h ON h.id_hito = ev.id_hito
     ORDER BY ev.codigo_resena DESC;
  `;
  const { rows: filas } = await queryWithRole(consulta, [], pgRole);
  return filas;
}

async function crearEvaluacion(datos, pgRole = 'rol_visitante') {
  return withTransaction(async (conexion) => {
    const { rows: filas } = await conexion.query(
      `INSERT INTO EVALUACION
       (calificacion, seguridad_percibida, opinion, marca_verificada, id_usuario_visitante, id_ruta, id_hito)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [
        Number(datos.calificacion),
        Number(datos.seguridad_percibida),
        datos.opinion || null,
        Boolean(datos.marca_verificada),
        Number(datos.id_usuario_visitante),
        datos.id_ruta ? Number(datos.id_ruta) : null,
        datos.id_hito ? Number(datos.id_hito) : null
      ]
    );
    return filas[0];
  }, pgRole);
}

async function listarEvaluacionesCC08(pgRole = null) {
  const consulta = `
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
  const { rows: filas } = await queryWithRole(consulta, [], pgRole);
  return filas;
}

async function obtenerResumenReputacion(tipoObj, idObj, pgRole = null) {
  const { rows: filas } = await queryWithRole(
    `SELECT * FROM fn_resumen_reputacion_destino($1, $2)`,
    [tipoObj, Number(idObj)],
    pgRole
  );
  return filas[0] || null;
}

async function safeQueryRole(sql, pgRole) {
  try {
    const { rows } = await queryWithRole(sql, [], pgRole);
    return rows;
  } catch (err) {
    if (err.code === '42501') return [];
    throw err;
  }
}

async function obtenerCatalogosModuloD(pgRole = null) {
  const [rutas, hitos, vias, comercios, instituciones] = await Promise.all([
    safeQueryRole(`SELECT id_ruta, nombre_ruta, tipo_ruta FROM RUTA ORDER BY id_ruta`, pgRole),
    safeQueryRole(`SELECT id_hito, nombre, estado_op FROM HITO ORDER BY id_hito`, pgRole),
    safeQueryRole(`SELECT id_via, nombre_via, tipo_condicion FROM VIA ORDER BY id_via`, pgRole),
    safeQueryRole(`SELECT ca.id_usuario, ca.razon_social FROM COMERCIO_ALIADO ca JOIN USUARIO u ON u.id_usuario = ca.id_usuario WHERE u.estado_cuenta = 'Activa' ORDER BY ca.razon_social`, pgRole),
    safeQueryRole(`SELECT id_usuario, denominacion_oficial FROM INSTITUCION ORDER BY id_usuario`, pgRole)
  ]);
  return { rutas, hitos, vias, comercios, instituciones };
}

// Reportes del modulo usando el rol de PostgreSQL si viene en la peticion
async function obtenerReporteREP03(pgRole = null) {
  const { rows: filas } = await queryWithRole(`SELECT * FROM vw_rep03_rendimiento_experiencias`, [], pgRole);
  return filas;
}

async function obtenerReporteREP04(pgRole = null) {
  const { rows: filas } = await queryWithRole(`SELECT * FROM vw_rep04_semaforo_incidencias`, [], pgRole);
  return filas;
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
  obtenerCatalogosModuloD,
  obtenerReporteREP03,
  obtenerReporteREP04
};
