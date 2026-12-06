/**
 * CAPA CONFIGURACIÓN — Conexión Transaccional PostgreSQL 16
 * Proyecto: RutasVenezuela (INFO-02012 — UCAB)
 * Autor: Equipo RutasVenezuela (Líder Técnico: Gabriel)
 */
const { Pool } = require('pg');
require('dotenv').config();

const pool = new Pool({
  host: process.env.PGHOST || 'localhost',
  port: Number(process.env.PGPORT || 5432),
  database: process.env.PGDATABASE || 'rutas_venezuela',
  user: process.env.PGUSER || 'usr_admin_rv',
  password: process.env.PGPASSWORD || 'RvAdmin#2026!',
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 3000
});

const ALLOWED_ROLES = new Set([
  'rol_admin_bd',
  'rol_institucion',
  'rol_guia',
  'rol_comercio',
  'rol_visitante',
  'rol_anonimo'
]);

/**
 * Ejecuta una función transaccional opcionalmente bajo un rol RBAC específico
 * mediante SET LOCAL ROLE dentro de la transacción.
 */
async function withTransaction(callback, pgRole = null, readOnly = false) {
  const client = await pool.connect();
  try {
    await client.query(readOnly ? 'BEGIN READ ONLY' : 'BEGIN');
    if (pgRole && ALLOWED_ROLES.has(pgRole)) {
      await client.query(`SET LOCAL ROLE ${pgRole}`);
    }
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

/**
 * Ejecuta consultas SELECT aplicando el rol RBAC seleccionado en la sesión Web.
 */
async function queryWithRole(sql, params = [], pgRole = null) {
  return withTransaction((client) => client.query(sql, params), pgRole, true);
}

/**
 * Traduce códigos SQLSTATE de PostgreSQL (Triggers P0001, CHECK 23514, UNIQUE 23505, FK 23503)
 * a respuestas HTTP claras para la interfaz MVC.
 */
function mapPgError(err) {
  if (!err || !err.code) {
    return { status: 500, code: 'INTERNAL', message: err?.message || 'Error interno del servidor' };
  }
  const map = {
    P0001: { status: 422, label: 'Regla de Negocio / Trigger PL/pgSQL' },
    '23505': { status: 409, label: 'Violación de Unicidad (UNIQUE)' },
    '23514': { status: 422, label: 'Violación de Restricción de Dominio/Tupla (CHECK)' },
    '23503': { status: 409, label: 'Violación de Integridad Referencial (FOREIGN KEY)' },
    '23502': { status: 400, label: 'Campo Obligatorio Nulo (NOT NULL)' },
    '42501': { status: 403, label: 'Permiso Denegado por Seguridad RBAC' }
  };
  const info = map[err.code] || { status: 500, label: `PostgreSQL ${err.code}` };
  return {
    status: info.status,
    code: err.code,
    type: info.label,
    message: err.message
  };
}

module.exports = {
  pool,
  withTransaction,
  queryWithRole,
  mapPgError
};
