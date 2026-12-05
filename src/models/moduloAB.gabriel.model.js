/**
 * CAPA MODELO (MVC) — Módulos A y B: Territorio, Hitos, RA, Rutas, Paradas y Vías
 * Responsable / Autor: Gabriel (INFO-02012 — UCAB)
 */
const { pool, withTransaction, queryWithRole } = require('../config/db');

const HITO_SORT_WHITELIST = {
  id_hito: 'h.id_hito',
  nombre: 'h.nombre',
  estado_op: 'h.estado_op',
  cod_estado: 'h.cod_estado',
  elevacion: 'h.elevacion'
};

const RUTA_SORT_WHITELIST = {
  id_ruta: 'r.id_ruta',
  nombre_ruta: 'r.nombre_ruta',
  dificultad: 'r.dificultad',
  duracion_est_min: 'r.duracion_est_min',
  distancia_total_km: 'r.distancia_total_km',
  costo_est: 'r.costo_est'
};

async function listarHitos({ q = '', cod_estado = '', estado_op = '', page = 1, limit = 8, sortBy = 'id_hito', sortDir = 'ASC' }) {
  const safeSort = HITO_SORT_WHITELIST[sortBy] || 'h.id_hito';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const offset = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));

  const sql = `
    SELECT h.id_hito, h.nombre, h.descripcion, h.latitud, h.longitud, h.elevacion,
           h.estado_op, h.es_libre_acceso, h.cod_estado, e.nombre AS estado_nombre,
           h.nombre_mun, h.nombre_par,
           COUNT(*) OVER() AS total_registros
      FROM HITO h
      JOIN ESTADO e ON e.cod_estado = h.cod_estado
     WHERE ($1 = '' OR LOWER(h.nombre) LIKE LOWER('%' || $1 || '%') OR LOWER(COALESCE(h.descripcion,'')) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR h.cod_estado = $2)
       AND ($3 = '' OR h.estado_op = $3)
     ORDER BY ${safeSort} ${safeDir}
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await pool.query(sql, [q.trim(), cod_estado.trim(), estado_op.trim(), Number(limit), offset]);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: Number(limit) };
}

async function registrarHitoConHorario(payload, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_registrar_hito_con_horario($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
      [
        payload.nombre,
        payload.descripcion || null,
        payload.latitud,
        payload.longitud,
        payload.elevacion,
        payload.estado_op || 'Operativo',
        payload.es_libre_acceso ?? true,
        payload.cod_estado,
        payload.nombre_mun,
        payload.nombre_par,
        payload.cod_cat || 'HIST',
        payload.dia_semana || null,
        payload.hora_apertura || null,
        payload.hora_cierre || null
      ]
    );
    return { created: true };
  }, pgRole);
}

async function actualizarEstadoHito(id_hito, estado_op, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE HITO SET estado_op = $1 WHERE id_hito = $2 RETURNING *`,
      [estado_op, Number(id_hito)]
    );
    return rows[0] || null;
  }, pgRole);
}

async function listarAnclajesRA(id_hito = null) {
  const sql = `
    SELECT pa.*, h.nombre AS nombre_hito, h.estado_op, r3d.formato, r3d.peso_mb, r3d.url_recurso
      FROM PUNTO_ANCLAJE_RA pa
      JOIN HITO h ON h.id_hito = pa.id_hito
      JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso
     WHERE ($1::BIGINT IS NULL OR pa.id_hito = $1)
     ORDER BY pa.id_hito, pa.num_anclaje;
  `;
  const { rows } = await pool.query(sql, [id_hito ? Number(id_hito) : null]);
  return rows;
}

async function crearAnclajeRA(payload, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO PUNTO_ANCLAJE_RA
       (id_hito, num_anclaje, radio_act, altitud_suelo, escala_vis, azimut, inclinacion, rotacion, latitud_anc, longitud_anc, cod_recurso)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING *`,
      [
        Number(payload.id_hito), Number(payload.num_anclaje), payload.radio_act,
        payload.altitud_suelo, payload.escala_vis, payload.azimut,
        payload.inclinacion, payload.rotacion, payload.latitud_anc,
        payload.longitud_anc, payload.cod_recurso
      ]
    );
    return rows[0];
  }, pgRole);
}

async function eliminarAnclajeRA(id_hito, num_anclaje, pgRole = 'rol_admin_bd') {
  return withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `DELETE FROM PUNTO_ANCLAJE_RA WHERE id_hito = $1 AND num_anclaje = $2`,
      [Number(id_hito), Number(num_anclaje)]
    );
    return rowCount > 0;
  }, pgRole);
}

async function consultarProyeccionRA3D({ lat_u, lon_u, alt_u }) {
  const sql = `
    SELECT h.id_hito, h.nombre AS hito, pa.num_anclaje, r3d.cod_recurso, r3d.formato, r3d.url_recurso,
           pa.azimut, pa.inclinacion, pa.rotacion, pa.escala_vis, pa.radio_act,
           fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo, $1, $2, $3) AS distancia_euclidiana_3d_m
      FROM PUNTO_ANCLAJE_RA pa
      JOIN HITO h ON h.id_hito = pa.id_hito
      JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso
     WHERE h.estado_op = 'Operativo'
       AND fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo, $1, $2, $3) <= pa.radio_act
     ORDER BY distancia_euclidiana_3d_m ASC;
  `;
  const { rows } = await pool.query(sql, [Number(lat_u), Number(lon_u), Number(alt_u)]);
  return rows;
}

async function listarRutas({ q = '', dificultad = '', tipo_ruta = '', page = 1, limit = 8, sortBy = 'id_ruta', sortDir = 'ASC' }) {
  const safeSort = RUTA_SORT_WHITELIST[sortBy] || 'r.id_ruta';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const offset = (Math.max(1, Number(page)) - 1) * Math.max(1, Number(limit));

  const sql = `
    SELECT r.*, rf.horario_salida, rf.guia_curador, rf.cupo_maximo,
           rd.preferencia_transporte, rd.ritmo_caminata,
           COUNT(*) OVER() AS total_registros
      FROM RUTA r
      LEFT JOIN RUTA_FIJA rf ON rf.id_ruta = r.id_ruta
      LEFT JOIN RUTA_DINAMICA rd ON rd.id_ruta = r.id_ruta
     WHERE ($1 = '' OR LOWER(r.nombre_ruta) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR r.dificultad = $2)
       AND ($3 = '' OR r.tipo_ruta = $3)
     ORDER BY ${safeSort} ${safeDir}
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await pool.query(sql, [q.trim(), dificultad.trim(), tipo_ruta.trim(), Number(limit), offset]);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: Number(limit) };
}

async function obtenerSecuenciaRuta(id_ruta) {
  const sql = `
    SELECT sr.*, h.nombre AS nombre_hito, pt.nombre_parada, pt.modalidad, pt.accesibilidad
      FROM SECUENCIA_RUTA sr
      LEFT JOIN HITO h ON h.id_hito = sr.id_hito
      LEFT JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
     WHERE sr.id_ruta = $1
     ORDER BY sr.num_secuencia ASC;
  `;
  const { rows } = await pool.query(sql, [Number(id_ruta)]);
  return rows;
}

async function agregarEscalaSecuencia(id_ruta, payload, pgRole = 'rol_guia') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO SECUENCIA_RUTA (id_ruta, num_secuencia, desnivel_acum, tiempo_escala, id_hito, cod_terminal)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [
        Number(id_ruta),
        Number(payload.num_secuencia),
        payload.desnivel_acum || 0,
        Number(payload.tiempo_escala || 15),
        payload.id_hito ? Number(payload.id_hito) : null,
        payload.cod_terminal || null
      ]
    );
    return rows[0];
  }, pgRole);
}

async function recomendarRutasAccesibles(cod_estado, nombre_mun, duracion_max) {
  const { rows } = await pool.query(
    `SELECT * FROM fn_recomendar_rutas_accesibles($1, $2, $3)`,
    [cod_estado, nombre_mun, Number(duracion_max)]
  );
  return rows;
}

async function crearRutaFijaInicial(payload, pgRole = 'rol_guia') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_crear_ruta_fija_inicial($1,$2,$3,$4,$5,$6,$7,$8,$9::TIME,$10,$11,$12,$13)`,
      [
        payload.nombre_ruta, payload.descripcion, payload.dificultad,
        Number(payload.duracion_est_min), payload.distancia_total_km, payload.costo_est,
        payload.cod_estado_inicio, payload.nombre_mun_inicio, payload.horario_salida,
        payload.guia_curador, Number(payload.cupo_maximo),
        Number(payload.id_hito_origen), payload.cod_terminal_escala
      ]
    );
    return { created: true };
  }, pgRole);
}

async function crearRutaDinamicaInicial(payload, pgRole = 'rol_guia') {
  return withTransaction(async (client) => {
    await client.query(
      `CALL sp_crear_ruta_dinamica_inicial($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      [
        payload.nombre_ruta, payload.descripcion, payload.dificultad,
        Number(payload.duracion_est_min), payload.distancia_total_km, payload.costo_est,
        payload.cod_estado_inicio, payload.nombre_mun_inicio,
        payload.preferencia_transporte, payload.ritmo_caminata,
        Number(payload.id_hito_origen), payload.cod_terminal_escala
      ]
    );
    return { created: true };
  }, pgRole);
}

async function obtenerFichaHitoCC01(id_hito) {
  const sql = `
    SELECT h.id_hito, h.nombre AS nombre_hito, h.descripcion, h.latitud, h.longitud, h.elevacion,
           e.nombre AS estado, h.nombre_mun, h.nombre_par, h.estado_op, h.es_libre_acceso,
           STRING_AGG(DISTINCT ch.nombre_cat, ', ') AS categorias,
           STRING_AGG(DISTINCT r.nombre_ruta || ' (' || r.tipo_ruta || ')', '; ') AS rutas_asociadas
      FROM HITO h
      JOIN ESTADO e ON e.cod_estado = h.cod_estado
      LEFT JOIN HITO_CLASIFICADO_CATEGORIA hcc ON hcc.id_hito = h.id_hito
      LEFT JOIN CATEGORIA_HITO ch ON ch.cod_cat = hcc.cod_cat
      LEFT JOIN SECUENCIA_RUTA sr ON sr.id_hito = h.id_hito
      LEFT JOIN RUTA r ON r.id_ruta = sr.id_ruta
     WHERE h.id_hito = $1
     GROUP BY h.id_hito, h.nombre, h.descripcion, h.latitud, h.longitud, h.elevacion,
              e.nombre, h.nombre_mun, h.nombre_par, h.estado_op, h.es_libre_acceso;
  `;
  const { rows } = await pool.query(sql, [Number(id_hito)]);
  return rows[0] || null;
}

async function listarVias() {
  const sql = `
    SELECT v.*, COALESCE(STRING_AGG(vmp.modo_transporte, ', ' ORDER BY vmp.modo_transporte), '') AS modos_permitidos
      FROM VIA v
      LEFT JOIN VIA_MODOS_PERMITIDOS vmp ON vmp.id_via = v.id_via
     GROUP BY v.id_via
     ORDER BY v.id_via ASC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function asignarModoVia(id_via, modo_transporte, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO VIA_MODOS_PERMITIDOS (id_via, modo_transporte) VALUES ($1, $2) RETURNING *`,
      [Number(id_via), modo_transporte]
    );
    return rows[0];
  }, pgRole);
}

async function actualizarCondicionVia(id_via, tipo_condicion, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE VIA SET tipo_condicion = $1 WHERE id_via = $2 RETURNING *`,
      [tipo_condicion, Number(id_via)]
    );
    return rows[0] || null;
  }, pgRole);
}

async function listarParadas() {
  const sql = `
    SELECT pt.*, v.nombre_via, v.tipo_condicion AS condicion_via
      FROM PARADA_TRANSPORTE pt
      JOIN VIA v ON v.id_via = pt.id_via
     ORDER BY pt.nombre_parada ASC;
  `;
  const { rows } = await pool.query(sql);
  return rows;
}

async function consultarParadasOperativasCC04(id_ruta) {
  const sql = `
    SELECT sr.num_secuencia, pt.cod_terminal, pt.nombre_parada, pt.modalidad,
           pt.accesibilidad, v.nombre_via, v.tipo_condicion
      FROM SECUENCIA_RUTA sr
      JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
      JOIN VIA v ON v.id_via = pt.id_via
     WHERE sr.id_ruta = $1
       AND pt.estado_operativo = 'Activa'
       AND v.tipo_condicion <> 'Clausurada'
       AND NOT EXISTS (
           SELECT 1 FROM INCIDENCIA inc
            WHERE inc.id_via = v.id_via
              AND inc.estado_incidencia IN ('Reportada', 'En Verificacion', 'En Reparacion')
       )
     ORDER BY sr.num_secuencia ASC;
  `;
  const { rows } = await pool.query(sql, [Number(id_ruta)]);
  return rows;
}

async function obtenerReporteREP01(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep01_matriz_intermodalidad`, [], pgRole);
  return rows;
}

async function obtenerCatalogosTerritorio() {
  const [estados, municipios, parroquias, categorias, recursos, paradas, hitos, vias] = await Promise.all([
    pool.query(`SELECT cod_estado, nombre FROM ESTADO ORDER BY nombre`),
    pool.query(`SELECT cod_estado, nombre_mun FROM MUNICIPIO ORDER BY cod_estado, nombre_mun`),
    pool.query(`SELECT cod_estado, nombre_mun, nombre_par FROM PARROQUIA ORDER BY cod_estado, nombre_mun, nombre_par`),
    pool.query(`SELECT cod_cat, nombre_cat FROM CATEGORIA_HITO ORDER BY nombre_cat`),
    pool.query(`SELECT cod_recurso, formato, peso_mb FROM RECURSO_3D ORDER BY cod_recurso`),
    pool.query(`SELECT cod_terminal, nombre_parada, modalidad, estado_operativo, accesibilidad FROM PARADA_TRANSPORTE ORDER BY nombre_parada`),
    pool.query(`SELECT id_hito, nombre, estado_op, cod_estado, nombre_mun FROM HITO ORDER BY id_hito`),
    pool.query(`SELECT id_via, nombre_via, tipo_infraestructura, tipo_condicion FROM VIA ORDER BY id_via`)
  ]);
  return {
    estados: estados.rows,
    municipios: municipios.rows,
    parroquias: parroquias.rows,
    categorias: categorias.rows,
    recursos: recursos.rows,
    paradas: paradas.rows,
    hitos: hitos.rows,
    vias: vias.rows
  };
}

module.exports = {
  listarHitos,
  registrarHitoConHorario,
  actualizarEstadoHito,
  listarAnclajesRA,
  crearAnclajeRA,
  eliminarAnclajeRA,
  consultarProyeccionRA3D,
  listarRutas,
  obtenerSecuenciaRuta,
  agregarEscalaSecuencia,
  recomendarRutasAccesibles,
  crearRutaFijaInicial,
  crearRutaDinamicaInicial,
  obtenerFichaHitoCC01,
  listarVias,
  asignarModoVia,
  actualizarCondicionVia,
  listarParadas,
  consultarParadasOperativasCC04,
  obtenerReporteREP01,
  obtenerCatalogosTerritorio
};
