/**
 * CAPA CONTROLADOR (MVC) — Módulo C: Actores, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 */
const crypto = require('crypto');
const model = require('../models/moduloC.javier.model');
const { handleAsync, sendCsv } = require('./controllerUtils');

// ----------------------------------------------------------------------------
// SESIONES. Al iniciar sesión el servidor entrega un token aleatorio y guarda
// en memoria qué actor lo usa y con qué rol de PostgreSQL. El navegador lo
// envía en la cabecera "Authorization: Bearer <token>". La sesión dura 8 horas
// y se pierde si el servidor se reinicia.
// ----------------------------------------------------------------------------
const sesiones = new Map();
const DURACION_SESION_MS = 8 * 60 * 60 * 1000;
const ROLES_WEB = ['rol_admin_bd', 'rol_institucion', 'rol_guia', 'rol_comercio', 'rol_visitante'];

function sesionDe(req) {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  const sesion = sesiones.get(token);
  if (!sesion) return null;
  if (sesion.vence < Date.now()) {
    sesiones.delete(token);
    return null;
  }
  return { token, ...sesion };
}

// Rol de PostgreSQL con el que se atiende la petición: el del actor que inició
// sesión; sin sesión, el del selector "Rol Activo RBAC" (cabecera x-pg-role),
// como en el resto de la aplicación. Un rol desconocido se rechaza.
function rolDe(req) {
  const sesion = sesionDe(req);
  if (sesion) return sesion.actor.rol_bd;
  const rol = req.headers['x-pg-role'] || 'rol_admin_bd';
  if (!ROLES_WEB.includes(rol)) {
    const err = new Error(`El rol "${rol}" no está permitido.`);
    err.code = '42501';
    throw err;
  }
  return rol;
}

// Al suspender o dar de baja una cuenta se cierran sus sesiones abiertas.
function cerrarSesionesDe(id_usuario) {
  for (const [token, sesion] of sesiones) {
    if (Number(sesion.actor.id_usuario) === Number(id_usuario)) sesiones.delete(token);
  }
}

const noAutorizado = (res, message) => res.status(401).json({ ok: false, error: { message } });
const noEncontrado = (res, message) => res.status(404).json({ ok: false, error: { message } });

// POST /sesion { tipo_actor, identificador, identificador2, clave }
//   Visitante: identificador = documento, identificador2 = Cedula o Pasaporte
//   Guia: identificador = RTN, identificador2 = código de licencia
//   Comercio / Institucion: identificador = RIF
exports.postSesion = handleAsync(async (req, res) => {
  const { tipo_actor, identificador, clave } = req.body;
  if (!tipo_actor || !identificador || !clave) {
    return res.status(400).json({ ok: false, error: { message: 'Indique tipo de actor, identificador y contraseña.' } });
  }
  const actor = await model.autenticarActor(req.body);
  if (!actor) return noAutorizado(res, 'Identificador o contraseña incorrectos, o la cuenta no está activa.');

  const token = crypto.randomBytes(24).toString('hex');
  sesiones.set(token, { actor, vence: Date.now() + DURACION_SESION_MS });
  res.json({ ok: true, token, actor });
});

// GET /sesion: actor de la sesión actual.
exports.getSesion = handleAsync(async (req, res) => {
  const sesion = sesionDe(req);
  if (!sesion) return noAutorizado(res, 'No hay una sesión activa.');
  res.json({ ok: true, actor: sesion.actor });
});

// DELETE /sesion: cierra la sesión.
exports.deleteSesion = handleAsync(async (req, res) => {
  const sesion = sesionDe(req);
  if (sesion) sesiones.delete(sesion.token);
  res.json({ ok: true });
});

// ----------------------------------------------------------------------------
// CRUD-05: Padrón de actores
// ----------------------------------------------------------------------------
exports.getUsuarios = handleAsync(async (req, res) => {
  const result = await model.listarUsuarios(req.query, rolDe(req));
  res.json({ ok: true, ...result });
});

exports.getUsuario = handleAsync(async (req, res) => {
  const data = await model.obtenerUsuario(req.params.id, rolDe(req));
  if (!data) return noEncontrado(res, 'No existe el usuario.');
  res.json({ ok: true, data });
});

// El visitante se registra solo (rol_anonimo), no hace falta sesión.
exports.postVisitante = handleAsync(async (req, res) => {
  const data = await model.registrarVisitante(req.body);
  res.status(201).json({ ok: true, ...data });
});

exports.postGuia = handleAsync(async (req, res) => {
  const data = await model.registrarGuia(req.body, rolDe(req));
  res.status(201).json({ ok: true, ...data });
});

exports.postComercio = handleAsync(async (req, res) => {
  const data = await model.registrarComercio(req.body, rolDe(req));
  res.status(201).json({ ok: true, ...data });
});

exports.postInstitucion = handleAsync(async (req, res) => {
  const data = await model.registrarInstitucion(req.body, rolDe(req));
  res.status(201).json({ ok: true, ...data });
});

exports.putUsuario = handleAsync(async (req, res) => {
  const data = await model.actualizarUsuario(req.params.id, req.body, rolDe(req));
  if (!data) return noEncontrado(res, 'No existe el usuario.');
  res.json({ ok: true, ...data });
});

exports.patchEstadoCuenta = handleAsync(async (req, res) => {
  const data = await model.cambiarEstadoCuenta(req.params.id, req.body.estado_cuenta, rolDe(req));
  if (data.estado_cuenta !== 'Activa') cerrarSesionesDe(data.id_usuario);
  res.json({ ok: true, ...data });
});

// Baja lógica: la cuenta pasa a "Inactiva" y no puede iniciar sesión.
exports.deleteUsuario = handleAsync(async (req, res) => {
  const data = await model.cambiarEstadoCuenta(req.params.id, 'Inactiva', rolDe(req));
  cerrarSesionesDe(data.id_usuario);
  res.json({ ok: true, ...data });
});

// Cada actor cambia solo su propia contraseña, con la sesión iniciada.
exports.patchClave = handleAsync(async (req, res) => {
  const sesion = sesionDe(req);
  if (!sesion) return noAutorizado(res, 'Inicie sesión para cambiar su contraseña.');
  if (Number(req.params.id) !== Number(sesion.actor.id_usuario)) {
    return res.status(403).json({ ok: false, error: { message: 'Solo puede cambiar su propia contraseña.' } });
  }
  const data = await model.cambiarClave(
    sesion.actor.id_usuario, req.body.clave_actual, req.body.clave_nueva, sesion.actor.rol_bd
  );
  res.json({ ok: true, ...data });
});

exports.getGuiasCC05 = handleAsync(async (req, res) => {
  const data = await model.listarDirectorioGuiasCC05();
  res.json({ ok: true, data });
});

exports.getCredenciales = handleAsync(async (req, res) => {
  const data = await model.listarCredenciales();
  res.json({ ok: true, data });
});

exports.postEmitirCredencial = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.emitirCredencial(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postRevocarCredencial = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.revocarCredencial(req.params.id, pgRole);
  res.json({ ok: true, ...result });
});

exports.getVerificarCredencialCC06 = handleAsync(async (req, res) => {
  const data = await model.verificarCredencialCC06(req.params.token);
  res.json({ ok: true, data });
});

exports.getServicios = handleAsync(async (req, res) => {
  const data = await model.listarServicios();
  res.json({ ok: true, data });
});

exports.postServicio = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_comercio';
  const data = await model.crearServicio(req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.deleteServicio = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_comercio';
  const ok = await model.eliminarServicio(req.params.id, pgRole);
  if (!ok) return res.status(404).json({ ok: false, error: { message: 'Servicio no encontrado' } });
  res.json({ ok: true, deleted: true });
});

exports.getReporteREP02 = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || null;
  const data = await model.obtenerReporteREP02(pgRole);
  if (req.query.format === 'csv') return sendCsv(res, 'REP02_redencion_credenciales.csv', data);
  res.json({ ok: true, data });
});

exports.getReporteREP05 = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || null;
  const data = await model.obtenerReporteREP05(pgRole);
  if (req.query.format === 'csv') return sendCsv(res, 'REP05_monitoreo_comercios.csv', data);
  res.json({ ok: true, data });
});
