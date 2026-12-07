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

async function listarHitos({ q = '', cod_estado = '', estado_op = '', page = 1, limit = 8, sortBy = 'id_hito', sortDir = 'ASC' }, pgRole = null) {
  const safeSort = HITO_SORT_WHITELIST[sortBy] || 'h.id_hito';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 8));
  const offset = (Math.max(1, Number(page)) - 1) * safeLimit;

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
  const { rows } = await queryWithRole(sql, [q.trim(), cod_estado.trim(), estado_op.trim(), safeLimit, offset], pgRole);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: safeLimit };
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

async function listarAnclajesRA(id_hito = null, pgRole = null) {
  const sql = `
    SELECT pa.*, h.nombre AS nombre_hito, h.estado_op, h.cod_estado, h.nombre_mun, h.nombre_par,
           r3d.formato, r3d.peso_mb, r3d.url_recurso
      FROM PUNTO_ANCLAJE_RA pa
      JOIN HITO h ON h.id_hito = pa.id_hito
      JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso
     WHERE ($1::BIGINT IS NULL OR pa.id_hito = $1)
     ORDER BY pa.id_hito, pa.num_anclaje;
  `;
  const { rows } = await queryWithRole(sql, [id_hito ? Number(id_hito) : null], pgRole);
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

async function consultarProyeccionRA3D({ lat_u, lon_u, alt_u }, pgRole = null) {
  const sql = `
    SELECT h.id_hito, h.nombre AS hito, pa.num_anclaje, r3d.cod_recurso, r3d.formato, r3d.peso_mb, r3d.url_recurso,
           pa.azimut, pa.inclinacion, pa.rotacion, pa.escala_vis, pa.radio_act,
           pa.altitud_suelo, pa.latitud_anc, pa.longitud_anc,
           fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo, $1, $2, $3) AS distancia_euclidiana_3d_m
      FROM PUNTO_ANCLAJE_RA pa
      JOIN HITO h ON h.id_hito = pa.id_hito
      JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso
     WHERE h.estado_op = 'Operativo'
       AND fn_calcular_distancia_3d_m(pa.latitud_anc, pa.longitud_anc, pa.altitud_suelo, $1, $2, $3) <= pa.radio_act
     ORDER BY distancia_euclidiana_3d_m ASC;
  `;
  const { rows } = await queryWithRole(sql, [Number(lat_u), Number(lon_u), Number(alt_u)], pgRole);
  return rows;
}

async function listarRutas({ q = '', dificultad = '', tipo_ruta = '', page = 1, limit = 8, sortBy = 'id_ruta', sortDir = 'ASC' }, pgRole = null) {
  const safeSort = RUTA_SORT_WHITELIST[sortBy] || 'r.id_ruta';
  const safeDir = String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC';
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 8));
  const offset = (Math.max(1, Number(page)) - 1) * safeLimit;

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
  const { rows } = await queryWithRole(sql, [q.trim(), dificultad.trim(), tipo_ruta.trim(), safeLimit, offset], pgRole);
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: Number(page), limit: safeLimit };
}

async function obtenerSecuenciaRuta(id_ruta, pgRole = null) {
  const sql = `
    SELECT sr.*,
           h.nombre AS nombre_hito, h.estado_op AS estado_hito,
           pt.nombre_parada, pt.modalidad, pt.accesibilidad, pt.estado_operativo AS estado_parada,
           COALESCE(h.latitud, pt.latitud_parada) AS latitud,
           COALESCE(h.longitud, pt.longitud_parada) AS longitud,
           COALESCE(h.elevacion, pt.elevacion_parada) AS elevacion
      FROM SECUENCIA_RUTA sr
      LEFT JOIN HITO h ON h.id_hito = sr.id_hito
      LEFT JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = sr.cod_terminal
     WHERE sr.id_ruta = $1
     ORDER BY sr.num_secuencia ASC;
  `;
  const { rows } = await queryWithRole(sql, [Number(id_ruta)], pgRole);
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

async function recomendarRutasAccesibles(cod_estado, nombre_mun, duracion_max, pgRole = null) {
  const { rows } = await queryWithRole(
    `SELECT * FROM fn_recomendar_rutas_accesibles($1, $2, $3)`,
    [cod_estado, nombre_mun, Number(duracion_max)],
    pgRole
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

async function safeQueryRole(sql, params = [], pgRole = null) {
  try {
    const { rows } = await queryWithRole(sql, params, pgRole);
    return { rows, restricted: false };
  } catch (err) {
    if (err.code === '42501') return { rows: [], restricted: true };
    throw err;
  }
}

async function obtenerFichaHitoCC01(id_hito, pgRole = null) {
  const id = Number(id_hito);
  const baseSql = `
    SELECT h.id_hito, h.nombre AS nombre_hito, h.descripcion, h.latitud, h.longitud, h.elevacion,
           h.cod_estado, e.nombre AS estado, h.nombre_mun, h.nombre_par, h.estado_op, h.es_libre_acceso
      FROM HITO h
      JOIN ESTADO e ON e.cod_estado = h.cod_estado
     WHERE h.id_hito = $1;
  `;
  const { rows } = await queryWithRole(baseSql, [id], pgRole);
  if (!rows.length) return null;
  const hito = rows[0];

  const [cats, rutas, horarios, eventos, paradas, anclajes, servicios, reputacion] = await Promise.all([
    safeQueryRole(`SELECT ch.cod_cat, ch.nombre_cat FROM HITO_CLASIFICADO_CATEGORIA hcc JOIN CATEGORIA_HITO ch ON ch.cod_cat = hcc.cod_cat WHERE hcc.id_hito = $1 ORDER BY ch.nombre_cat`, [id], pgRole),
    safeQueryRole(`SELECT r.id_ruta, r.nombre_ruta, r.tipo_ruta, r.dificultad, sr.num_secuencia, sr.tiempo_escala FROM SECUENCIA_RUTA sr JOIN RUTA r ON r.id_ruta = sr.id_ruta WHERE sr.id_hito = $1 ORDER BY r.id_ruta`, [id], pgRole),
    safeQueryRole(`SELECT dia_semana, TO_CHAR(hora_apertura, 'HH24:MI') AS hora_apertura, TO_CHAR(hora_cierre, 'HH24:MI') AS hora_cierre FROM HITO_HORARIOS_VISITA WHERE id_hito = $1 ORDER BY CASE dia_semana WHEN 'Lunes' THEN 1 WHEN 'Martes' THEN 2 WHEN 'Miercoles' THEN 3 WHEN 'Jueves' THEN 4 WHEN 'Viernes' THEN 5 WHEN 'Sabado' THEN 6 ELSE 7 END, hora_apertura`, [id], pgRole),
    safeQueryRole(`SELECT id_evento, nom_evento, fecha_inicio, fecha_fin, descripcion FROM EVENTO_CULTURAL WHERE id_hito = $1 ORDER BY fecha_inicio ASC`, [id], pgRole),
    safeQueryRole(`SELECT hpi.cod_terminal, pt.nombre_parada, pt.modalidad, pt.estado_operativo, pt.accesibilidad, pt.tarifa_bs, hpi.distancia_metros FROM HITO_PARADA_INMEDIATA hpi JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = hpi.cod_terminal WHERE hpi.id_hito = $1 ORDER BY hpi.distancia_metros ASC`, [id], pgRole),
    safeQueryRole(`SELECT pa.num_anclaje, pa.radio_act, pa.altitud_suelo, pa.escala_vis, pa.azimut, pa.inclinacion, pa.rotacion, pa.latitud_anc, pa.longitud_anc, r3d.cod_recurso, r3d.formato, r3d.peso_mb, r3d.url_recurso FROM PUNTO_ANCLAJE_RA pa JOIN RECURSO_3D r3d ON r3d.cod_recurso = pa.cod_recurso WHERE pa.id_hito = $1 ORDER BY pa.num_anclaje ASC`, [id], pgRole),
    safeQueryRole(`SELECT DISTINCT sc.cod_servicio AS codigo_servicio, sc.nombre_servicio, sc.tipologia_servicio, sc.precio_servicio AS precio_referencial_bs, sc.descuento_pct_con_pase, ca.razon_social FROM SECUENCIA_RUTA sr JOIN SERVICIO_DISPONIBLE_EN_RUTA d ON d.id_ruta = sr.id_ruta JOIN SERVICIO_COMERCIAL sc ON sc.cod_servicio = d.cod_servicio JOIN COMERCIO_ALIADO ca ON ca.id_usuario = sc.id_usuario_comercio JOIN USUARIO u ON u.id_usuario = ca.id_usuario WHERE u.estado_cuenta = 'Activa' AND sr.id_hito = $1 ORDER BY precio_referencial_bs ASC`, [id], pgRole),
    safeQueryRole(`SELECT * FROM fn_resumen_reputacion_destino('HITO', $1)`, [id], pgRole)
  ]);

  return {
    ...hito,
    categorias: cats.rows.map((c) => c.nombre_cat).join(', ') || (cats.restricted ? '(restringido por RBAC)' : 'Sin categoría'),
    categorias_detalle: cats.rows,
    rutas_asociadas: rutas.rows.map((r) => `${r.nombre_ruta} (${r.tipo_ruta})`).join('; ') || 'Sin ruta asociada',
    rutas_detalle: rutas.rows,
    horarios: horarios.rows,
    eventos: eventos.rows,
    paradas_inmediatas: paradas.rows,
    anclajes_ra: anclajes.rows,
    servicios_parroquia: servicios.rows,
    reputacion: reputacion.rows[0] || null,
    secciones_restringidas: {
      horarios: horarios.restricted,
      eventos: eventos.restricted,
      anclajes_ra: anclajes.restricted,
      paradas_inmediatas: paradas.restricted
    }
  };
}

async function listarVias(pgRole = null) {
  const sql = `
    SELECT v.*, COALESCE(STRING_AGG(vmp.modo_transporte, ', ' ORDER BY vmp.modo_transporte), '') AS modos_permitidos
      FROM VIA v
      LEFT JOIN VIA_MODOS_PERMITIDOS vmp ON vmp.id_via = v.id_via
     GROUP BY v.id_via
     ORDER BY v.id_via ASC;
  `;
  const { rows } = await queryWithRole(sql, [], pgRole);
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

async function listarParadas(pgRole = null) {
  const sql = `
    SELECT pt.*, v.nombre_via, v.tipo_condicion AS condicion_via
      FROM PARADA_TRANSPORTE pt
      JOIN VIA v ON v.id_via = pt.id_via
     ORDER BY pt.nombre_parada ASC;
  `;
  const { rows } = await queryWithRole(sql, [], pgRole);
  return rows;
}

async function consultarParadasOperativasCC04(id_ruta, pgRole = null) {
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
  const { rows } = await queryWithRole(sql, [Number(id_ruta)], pgRole);
  return rows;
}

async function obtenerReporteREP01(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM vw_rep01_matriz_intermodalidad`, [], pgRole);
  return rows;
}

async function obtenerCatalogosTerritorio(pgRole = null) {
  const [estados, municipios, parroquias, categorias, recursos, paradas, hitos, vias] = await Promise.all([
    safeQueryRole(`SELECT cod_estado, nombre FROM ESTADO ORDER BY nombre`, [], pgRole),
    safeQueryRole(`SELECT cod_estado, nombre_mun FROM MUNICIPIO ORDER BY cod_estado, nombre_mun`, [], pgRole),
    safeQueryRole(`SELECT cod_estado, nombre_mun, nombre_par FROM PARROQUIA ORDER BY cod_estado, nombre_mun, nombre_par`, [], pgRole),
    safeQueryRole(`SELECT cod_cat, nombre_cat, descripcion FROM CATEGORIA_HITO ORDER BY nombre_cat`, [], pgRole),
    safeQueryRole(`SELECT cod_recurso, formato, peso_mb, url_recurso FROM RECURSO_3D ORDER BY cod_recurso`, [], pgRole),
    safeQueryRole(`SELECT cod_terminal, nombre_parada, modalidad, estado_operativo, accesibilidad, latitud_parada, longitud_parada, elevacion_parada FROM PARADA_TRANSPORTE ORDER BY nombre_parada`, [], pgRole),
    safeQueryRole(`SELECT id_hito, nombre, estado_op, es_libre_acceso, cod_estado, nombre_mun, nombre_par, latitud, longitud, elevacion FROM HITO ORDER BY id_hito`, [], pgRole),
    safeQueryRole(`SELECT id_via, nombre_via, tipo_infraestructura, tipo_condicion, velocidad_max_kmh FROM VIA ORDER BY id_via`, [], pgRole)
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

// Cobertura 100% de tablas restantes de Módulos A y B
async function listarHorariosHito(id_hito = null, pgRole = null) {
  const { rows } = await queryWithRole(
    `SELECT hh.*, h.nombre AS nombre_hito
       FROM HITO_HORARIOS_VISITA hh
       JOIN HITO h ON h.id_hito = hh.id_hito
      WHERE ($1::BIGINT IS NULL OR hh.id_hito = $1)
      ORDER BY hh.id_hito, hh.dia_semana, hh.hora_apertura`,
    [id_hito ? Number(id_hito) : null],
    pgRole
  );
  return rows;
}

async function agregarHorarioHito(id_hito, p, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO HITO_HORARIOS_VISITA (id_hito, dia_semana, hora_apertura, hora_cierre)
       VALUES ($1, $2, $3::TIME, $4::TIME) RETURNING *`,
      [Number(id_hito), p.dia_semana, p.hora_apertura, p.hora_cierre]
    );
    return rows[0];
  }, pgRole);
}

async function listarEventos(id_hito = null, pgRole = null) {
  const { rows } = await queryWithRole(
    `SELECT ec.*, h.nombre AS nombre_hito, h.cod_estado
       FROM EVENTO_CULTURAL ec
       JOIN HITO h ON h.id_hito = ec.id_hito
      WHERE ($1::BIGINT IS NULL OR ec.id_hito = $1)
      ORDER BY ec.fecha_inicio ASC`,
    [id_hito ? Number(id_hito) : null],
    pgRole
  );
  return rows;
}

async function crearEventoCultural(p, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO EVENTO_CULTURAL (nom_evento, fecha_inicio, fecha_fin, descripcion, id_hito)
       VALUES ($1, $2::DATE, $3::DATE, $4, $5) RETURNING *`,
      [p.nom_evento, p.fecha_inicio, p.fecha_fin, p.descripcion || null, Number(p.id_hito)]
    );
    return rows[0];
  }, pgRole);
}

async function asignarCategoriaHito(id_hito, cod_cat, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO HITO_CLASIFICADO_CATEGORIA (id_hito, cod_cat) VALUES ($1, $2) RETURNING *`,
      [Number(id_hito), cod_cat]
    );
    return rows[0];
  }, pgRole);
}

async function listarRecursos3D(pgRole = null) {
  const { rows } = await queryWithRole(`SELECT * FROM RECURSO_3D ORDER BY cod_recurso ASC`, [], pgRole);
  return rows;
}

async function crearRecurso3D(p, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO RECURSO_3D (cod_recurso, formato, peso_mb, url_recurso) VALUES ($1, $2, $3, $4) RETURNING *`,
      [p.cod_recurso, p.formato, p.peso_mb, p.url_recurso]
    );
    return rows[0];
  }, pgRole);
}

async function crearVia(p, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO VIA (nombre_via, tipo_condicion, tipo_infraestructura, velocidad_max_kmh)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [p.nombre_via, p.tipo_condicion || 'Optima', p.tipo_infraestructura, Number(p.velocidad_max_kmh)]
    );
    return rows[0];
  }, pgRole);
}

async function listarConexionesViales(pgRole = null) {
  const { rows } = await queryWithRole(
    `SELECT vcv.id_via_origen, vo.nombre_via AS via_origen, vcv.id_via_destino, vd.nombre_via AS via_destino
       FROM VIA_CONECTA_VIA vcv
       JOIN VIA vo ON vo.id_via = vcv.id_via_origen
       JOIN VIA vd ON vd.id_via = vcv.id_via_destino
      ORDER BY vcv.id_via_origen, vcv.id_via_destino`,
    [],
    pgRole
  );
  return rows;
}

async function crearConexionVial(id_via_origen, id_via_destino, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO VIA_CONECTA_VIA (id_via_origen, id_via_destino) VALUES ($1, $2) RETURNING *`,
      [Number(id_via_origen), Number(id_via_destino)]
    );
    return rows[0];
  }, pgRole);
}

async function actualizarEstadoParada(cod_terminal, estado_operativo, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE PARADA_TRANSPORTE SET estado_operativo = $1 WHERE cod_terminal = $2 RETURNING *`,
      [estado_operativo, cod_terminal]
    );
    return rows[0] || null;
  }, pgRole);
}

async function listarParadasInmediatas(id_hito = null, pgRole = null) {
  const { rows } = await queryWithRole(
    `SELECT hpi.*, h.nombre AS nombre_hito, pt.nombre_parada, pt.modalidad, pt.accesibilidad, pt.estado_operativo
       FROM HITO_PARADA_INMEDIATA hpi
       JOIN HITO h ON h.id_hito = hpi.id_hito
       JOIN PARADA_TRANSPORTE pt ON pt.cod_terminal = hpi.cod_terminal
      WHERE ($1::BIGINT IS NULL OR hpi.id_hito = $1)
      ORDER BY hpi.id_hito, hpi.distancia_metros ASC`,
    [id_hito ? Number(id_hito) : null],
    pgRole
  );
  return rows;
}

async function vincularParadaInmediata(p, pgRole = 'rol_institucion') {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO HITO_PARADA_INMEDIATA (id_hito, cod_terminal, distancia_metros) VALUES ($1, $2, $3) RETURNING *`,
      [Number(p.id_hito), p.cod_terminal, p.distancia_metros]
    );
    return rows[0];
  }, pgRole);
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
  obtenerCatalogosTerritorio,
  listarHorariosHito,
  agregarHorarioHito,
  listarEventos,
  crearEventoCultural,
  asignarCategoriaHito,
  listarRecursos3D,
  crearRecurso3D,
  crearVia,
  listarConexionesViales,
  crearConexionVial,
  actualizarEstadoParada,
  listarParadasInmediatas,
  vincularParadaInmediata
};
