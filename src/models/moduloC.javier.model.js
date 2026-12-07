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

// Devuelve { id_usuario, tipo_usuario, nombre_mostrar, correo, rol_bd } o null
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
  correo: 'u.correo',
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
           COALESCE(v.nombres || ' ' || v.apellidos, 'Guía ' || g.nro_rtn, ca.razon_social, i.denominacion_oficial) AS nombre,
           COALESCE(v.tipo_doc || ' ' || v.num_doc, g.nro_rtn, ca.rif_comercio, i.rif_institucion) AS identificador,
           u.correo, u.estado_cuenta, u.fecha_registro,
           COUNT(*) OVER() AS total_registros
      FROM USUARIO u
      LEFT JOIN VISITANTE v        ON v.id_usuario = u.id_usuario
      LEFT JOIN GUIA g             ON g.id_usuario = u.id_usuario
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = u.id_usuario
      LEFT JOIN INSTITUCION i      ON i.id_usuario = u.id_usuario
     WHERE ($1 = '' OR LOWER(u.correo) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(COALESCE(v.nombres || ' ' || v.apellidos, ca.razon_social, i.denominacion_oficial, ''))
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
      `SELECT id_usuario, correo, fecha_registro, estado_cuenta, tipo_usuario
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
        p.correo, p.clave, p.tipo_doc, p.num_doc, p.nombres, p.apellidos, p.pais_origen,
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
      'CALL sp_registrar_guia($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL)',
      [
        p.correo, p.clave, p.nro_rtn, p.cod_licencia, p.acreditacion_oficial,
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
      'CALL sp_registrar_comercio($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL)',
      [
        p.correo, p.clave, p.rif_comercio, p.razon_social, p.categoria_comercial, Number(p.aforo_max),
        p.num_permiso_sanitario, p.hora_apertura, p.hora_cierre, valor(p.cuenta_bancaria)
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
        p.correo, p.clave, p.rif_institucion, p.denominacion_oficial, p.nivel_competencia,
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
      'UPDATE USUARIO SET correo = COALESCE($2, correo) WHERE id_usuario = $1 RETURNING tipo_usuario',
      [id, valor(p.correo)]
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

// Orden y paginado comunes a los listados.
function paginado({ page = 1, limit = 8, sortBy, sortDir = 'ASC' }, columnas, porDefecto) {
  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 8));
  const safePage = Math.max(1, Number(page) || 1);
  return {
    orden: columnas[sortBy] || porDefecto,
    dir: String(sortDir).toUpperCase() === 'DESC' ? 'DESC' : 'ASC',
    limit: safeLimit,
    page: safePage,
    offset: (safePage - 1) * safeLimit
  };
}

function resultado(rows, pag) {
  const total = rows.length ? Number(rows[0].total_registros) : 0;
  return { data: rows, total, page: pag.page, limit: pag.limit };
}

// ----------------------------------------------------------------------------
// DIRECTORIOS PÚBLICOS: guías (CC-05) y comercios aliados con cuenta activa.
// Solo usan columnas públicas, así cualquier actor puede consultarlos.
// ----------------------------------------------------------------------------
const GUIA_SORT_WHITELIST = {
  ranking: 'd.ranking_guia',
  rtn: 'd.nro_rtn',
  tarifa: 'd.tarifa_horaria',
  anos: 'd.anos_trayectoria',
  zona: 'd.zona_asignada'
};

// CC-05: el ranking se calcula entre todos los guías activos (más años de
// trayectoria primero y, a igual trayectoria, menor tarifa) y luego se filtra.
async function directorioGuias({ q = '', idioma = '', tarifa_max = '', ...opciones }, pgRole) {
  const pag = paginado(opciones, GUIA_SORT_WHITELIST, 'd.ranking_guia');
  const sql = `
    WITH directorio AS (
        SELECT g.id_usuario, g.nro_rtn, g.acreditacion_oficial, g.zona_asignada,
               g.anos_trayectoria, g.tarifa_horaria,
               STRING_AGG(gi.idioma, ', ' ORDER BY gi.idioma) AS idiomas,
               -- acompana: rutas que acompaña el guía
               (SELECT STRING_AGG(r.nombre_ruta, ', ' ORDER BY r.nombre_ruta)
                  FROM GUIA_ACOMPANA_RUTA ga
                  JOIN RUTA r ON r.id_ruta = ga.id_ruta
                 WHERE ga.id_usuario_guia = g.id_usuario) AS rutas_acompana,
               DENSE_RANK() OVER (ORDER BY g.anos_trayectoria DESC, g.tarifa_horaria ASC) AS ranking_guia
          FROM GUIA g
          JOIN USUARIO u ON u.id_usuario = g.id_usuario
          LEFT JOIN GUIA_IDIOMA gi ON gi.id_usuario = g.id_usuario
         WHERE u.estado_cuenta = 'Activa'
         GROUP BY g.id_usuario
    )
    SELECT d.*, COUNT(*) OVER() AS total_registros
      FROM directorio d
     WHERE ($1 = '' OR LOWER(d.nro_rtn) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(d.zona_asignada) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR LOWER(d.idiomas) LIKE LOWER('%' || $2 || '%'))
       AND ($3::NUMERIC IS NULL OR d.tarifa_horaria <= $3)
     ORDER BY ${pag.orden} ${pag.dir}, d.id_usuario
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await queryWithRole(
    sql, [String(q).trim(), String(idioma).trim(), valor(tarifa_max), pag.limit, pag.offset], pgRole
  );
  return resultado(rows, pag);
}

const COMERCIO_SORT_WHITELIST = {
  nombre: 'ca.razon_social',
  categoria: 'ca.categoria_comercial',
  aforo: 'ca.aforo_max',
  servicios: 'servicios'
};

async function directorioComercios({ q = '', categoria = '', ...opciones }, pgRole) {
  const pag = paginado(opciones, COMERCIO_SORT_WHITELIST, 'ca.razon_social');
  const sql = `
    SELECT ca.id_usuario, ca.rif_comercio, ca.razon_social, ca.categoria_comercial, ca.aforo_max,
           TO_CHAR(ca.hora_apertura, 'HH24:MI') || ' - ' || TO_CHAR(ca.hora_cierre, 'HH24:MI') AS horario_atencion,
           (SELECT COUNT(*) FROM SERVICIO_COMERCIAL sc WHERE sc.id_usuario_comercio = ca.id_usuario) AS servicios,
           COUNT(*) OVER() AS total_registros
      FROM COMERCIO_ALIADO ca
      JOIN USUARIO u ON u.id_usuario = ca.id_usuario
     WHERE u.estado_cuenta = 'Activa'
       AND ($1 = '' OR LOWER(ca.razon_social) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(ca.rif_comercio) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR ca.categoria_comercial = $2)
     ORDER BY ${pag.orden} ${pag.dir}, ca.id_usuario
     LIMIT $3 OFFSET $4;
  `;
  const { rows } = await queryWithRole(sql, [String(q).trim(), String(categoria).trim(), pag.limit, pag.offset], pgRole);
  return resultado(rows, pag);
}

// ----------------------------------------------------------------------------
// SERVICIOS COMERCIALES: catálogo para todos; cada comercio da de alta,
// modifica y elimina solo sus servicios (id_comercio = comercio de la sesión;
// null = el administrador, que opera sobre cualquiera).
// ----------------------------------------------------------------------------
const SERVICIO_SORT_WHITELIST = {
  codigo: 'sc.cod_servicio',
  nombre: 'sc.nombre_servicio',
  tipologia: 'sc.tipologia_servicio',
  precio: 'sc.precio_servicio',
  descuento: 'sc.descuento_pct_con_pase',
  comercio: 'ca.razon_social'
};

async function listarServicios({ q = '', tipologia = '', id_comercio = '', ...opciones }, pgRole) {
  const pag = paginado(opciones, SERVICIO_SORT_WHITELIST, 'sc.cod_servicio');
  const sql = `
    SELECT sc.cod_servicio, sc.nombre_servicio, sc.tipologia_servicio, sc.descripcion_servicio,
           sc.precio_servicio, sc.descuento_pct_con_pase, sc.id_usuario_comercio, ca.razon_social,
           -- disponible_en: rutas en las que está disponible el servicio
           (SELECT STRING_AGG(r.nombre_ruta, ', ' ORDER BY r.nombre_ruta)
              FROM SERVICIO_DISPONIBLE_EN_RUTA d
              JOIN RUTA r ON r.id_ruta = d.id_ruta
             WHERE d.cod_servicio = sc.cod_servicio) AS rutas,
           COUNT(*) OVER() AS total_registros
      FROM SERVICIO_COMERCIAL sc
      JOIN COMERCIO_ALIADO ca ON ca.id_usuario = sc.id_usuario_comercio
      JOIN USUARIO u          ON u.id_usuario = ca.id_usuario
     WHERE u.estado_cuenta = 'Activa'
       AND ($1 = '' OR LOWER(sc.nombre_servicio) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(COALESCE(sc.descripcion_servicio, '')) LIKE LOWER('%' || $1 || '%')
                    OR LOWER(ca.razon_social) LIKE LOWER('%' || $1 || '%'))
       AND ($2 = '' OR sc.tipologia_servicio = $2)
       AND ($3::BIGINT IS NULL OR sc.id_usuario_comercio = $3)
     ORDER BY ${pag.orden} ${pag.dir}, sc.cod_servicio
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await queryWithRole(
    sql, [String(q).trim(), String(tipologia).trim(), valor(id_comercio), pag.limit, pag.offset], pgRole
  );
  return resultado(rows, pag);
}

// El código SRV-#### lo asigna la secuencia de la tabla.
async function crearServicio(p, id_comercio, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `INSERT INTO SERVICIO_COMERCIAL
           (id_usuario_comercio, nombre_servicio, tipologia_servicio, descripcion_servicio,
            precio_servicio, descuento_pct_con_pase)
       VALUES ($1, $2, $3, $4, $5, COALESCE($6::NUMERIC, 0))
       RETURNING cod_servicio`,
      [Number(id_comercio), p.nombre_servicio, p.tipologia_servicio, valor(p.descripcion_servicio),
       p.precio_servicio, valor(p.descuento_pct_con_pase)]
    );
    return rows[0];
  }, pgRole);
}

async function actualizarServicio(codigo, p, id_comercio, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      `UPDATE SERVICIO_COMERCIAL
          SET nombre_servicio = COALESCE($3, nombre_servicio),
              tipologia_servicio = COALESCE($4, tipologia_servicio),
              descripcion_servicio = COALESCE($5, descripcion_servicio),
              precio_servicio = COALESCE($6, precio_servicio),
              descuento_pct_con_pase = COALESCE($7, descuento_pct_con_pase)
        WHERE cod_servicio = UPPER($1)
          AND ($2::BIGINT IS NULL OR id_usuario_comercio = $2)
       RETURNING cod_servicio`,
      [codigo, id_comercio, valor(p.nombre_servicio), valor(p.tipologia_servicio), valor(p.descripcion_servicio),
       valor(p.precio_servicio), valor(p.descuento_pct_con_pase)]
    );
    return rows[0] || null;
  }, pgRole);
}

async function eliminarServicio(codigo, id_comercio, pgRole) {
  return withTransaction(async (client) => {
    const { rowCount } = await client.query(
      `DELETE FROM SERVICIO_COMERCIAL
        WHERE cod_servicio = UPPER($1)
          AND ($2::BIGINT IS NULL OR id_usuario_comercio = $2)`,
      [codigo, id_comercio]
    );
    return rowCount > 0;
  }, pgRole);
}

// CC-09: servicios de una tipología disponibles a lo largo de una ruta.
async function serviciosEnRuta(id_ruta, { tipologia = '', desde = 1 }, pgRole) {
  const { rows } = await queryWithRole(
    'SELECT * FROM fn_servicios_en_ruta($1, $2, $3)',
    [Number(id_ruta), valor(tipologia), Number(desde) || 1],
    pgRole
  );
  return rows;
}

// ----------------------------------------------------------------------------
// CRUD-06: Credenciales de acceso (pases digitales).
// ----------------------------------------------------------------------------
const PASE_SORT_WHITELIST = {
  codigo: 'c.cod_verificacion',
  visita: 'c.fecha_hora_visita',
  estado: 'c.estado_credencial',
  monto: 'c.monto_abonado',
  reserva: 'reserva'
};

// id_visitante: el visitante de la sesión ve solo sus pases; null = todos
// (administrador e institución).
async function listarCredenciales({ q = '', estado = '', ...opciones }, id_visitante, pgRole) {
  const pag = paginado(opciones, PASE_SORT_WHITELIST, 'c.fecha_hora_visita');
  const sql = `
    SELECT c.cod_verificacion, c.id_usuario,
           CASE WHEN c.id_hito IS NOT NULL THEN 'Hito' ELSE 'Comercio' END AS tipo_reserva,
           COALESCE(h.nombre, 'Servicios de ' || ca.razon_social) AS reserva,
           COALESCE(ca.razon_social, 'Guía ' || g.nro_rtn) AS validador,
           c.fecha_hora_visita, c.cant_beneficiarios, c.monto_abonado,
           c.estado_credencial, c.fecha_hora_canje,
           COUNT(*) OVER() AS total_registros
      FROM CREDENCIAL_ACCESO c
      LEFT JOIN HITO h             ON h.id_hito = c.id_hito
      LEFT JOIN COMERCIO_ALIADO ca ON ca.id_usuario = c.id_usuario_comercio
      LEFT JOIN GUIA g             ON g.id_usuario = c.id_usuario_guia
     WHERE ($1::BIGINT IS NULL OR c.id_usuario = $1)
       AND ($2 = '' OR c.estado_credencial = $2)
       AND ($3 = '' OR LOWER(c.cod_verificacion) LIKE LOWER('%' || $3 || '%')
                    OR LOWER(COALESCE(h.nombre, ca.razon_social)) LIKE LOWER('%' || $3 || '%'))
     ORDER BY ${pag.orden} ${pag.dir}, c.cod_verificacion
     LIMIT $4 OFFSET $5;
  `;
  const { rows } = await queryWithRole(
    sql, [id_visitante, String(estado).trim(), String(q).trim(), pag.limit, pag.offset], pgRole
  );
  return resultado(rows, pag);
}

// Hitos que el visitante puede reservar: exigen pase (no son de libre acceso)
// y están operativos (RL-C10).
async function listarHitosConPase(pgRole) {
  const { rows } = await queryWithRole(
    `SELECT id_hito, nombre,
            nombre_par || ' (' || nombre_mun || ', ' || cod_estado || ')' AS ubicacion
       FROM HITO
      WHERE es_libre_acceso = FALSE
        AND estado_op = 'Operativo'
      ORDER BY nombre`,
    [],
    pgRole
  );
  return rows;
}

// El visitante compra un pase a su nombre. Ampara un hito (id_hito) y lo valida
// un guía o un comercio; sin hito, es un pase para los servicios del comercio
// que lo valida. El procedimiento valida las reglas y devuelve el código.
async function emitirCredencial(id_visitante, p, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'CALL sp_emitir_credencial($1, $2, $3, $4, $5, $6, $7, NULL)',
      [Number(id_visitante), p.fecha_hora_visita, p.monto_abonado, Number(p.cant_beneficiarios) || 1,
       valor(p.id_hito), valor(p.id_comercio_validador), valor(p.id_guia_validador)]
    );
    return { cod_verificacion: rows[0].p_codigo };
  }, pgRole);
}

// Cancela un pase. Si lo pide un visitante, el pase tiene que ser suyo
// (id_visitante); un pase ajeno se trata como inexistente.
async function cancelarCredencial(codigo, id_visitante, pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query(
      'SELECT id_usuario FROM CREDENCIAL_ACCESO WHERE cod_verificacion = UPPER(TRIM($1))',
      [codigo]
    );
    if (!rows.length || (id_visitante !== null && Number(rows[0].id_usuario) !== Number(id_visitante))) {
      return null;
    }
    await client.query('CALL sp_cancelar_credencial($1)', [codigo]);
    return { cod_verificacion: String(codigo).trim().toUpperCase(), estado_credencial: 'Cancelada' };
  }, pgRole);
}

// El guía o comercio de la sesión canjea el pase en el punto de acceso.
async function canjearCredencial(codigo, id_validador, pgRole) {
  return withTransaction(async (client) => {
    await client.query('CALL sp_canjear_credencial($1, $2)', [codigo, Number(id_validador)]);
    return { cod_verificacion: String(codigo).trim().toUpperCase(), estado_credencial: 'Canjeada' };
  }, pgRole);
}

// CC-06: autenticidad y vigencia de un pase por su código.
async function verificarCredencial(codigo, pgRole) {
  const { rows } = await queryWithRole('SELECT * FROM fn_verificar_credencial($1)', [codigo], pgRole);
  return rows[0] || null;
}

// Pasa a "Vencida" los pases emitidos cuya visita ya pasó (administrador).
async function vencerCredenciales(pgRole) {
  return withTransaction(async (client) => {
    const { rows } = await client.query('CALL sp_vencer_credenciales(NULL)');
    return { vencidas: Number(rows[0].p_vencidas) };
  }, pgRole);
}

// ----------------------------------------------------------------------------
// REPORTES REP-02 (resumen y detalle) y REP-05.
// ----------------------------------------------------------------------------
async function obtenerReporteREP02(pgRole) {
  const { rows } = await queryWithRole('SELECT * FROM vw_rep02_redencion_credenciales', [], pgRole);
  return rows;
}

async function obtenerDetalleREP02(pgRole) {
  const { rows } = await queryWithRole(
    'SELECT * FROM vw_rep02_detalle_credenciales ORDER BY fecha_hora_visita DESC', [], pgRole
  );
  return rows;
}

async function obtenerReporteREP05(pgRole) {
  const { rows } = await queryWithRole('SELECT * FROM vw_rep05_monitoreo_comercios_y_servicios', [], pgRole);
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
  directorioGuias,
  directorioComercios,
  listarServicios,
  crearServicio,
  actualizarServicio,
  eliminarServicio,
  serviciosEnRuta,
  listarCredenciales,
  listarHitosConPase,
  emitirCredencial,
  cancelarCredencial,
  canjearCredencial,
  verificarCredencial,
  vencerCredenciales,
  obtenerReporteREP02,
  obtenerDetalleREP02,
  obtenerReporteREP05
};
