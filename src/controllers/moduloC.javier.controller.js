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
const ROLES_WEB = ['rol_admin_bd', 'rol_institucion', 'rol_guia', 'rol_comercio', 'rol_visitante', 'rol_anonimo'];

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

// ----------------------------------------------------------------------------
// Quién opera. Con sesión: el actor (id, tipo y rol). Sin sesión, el rol del
// selector, sin actor: solo sirve al administrador y a la institución, que no
// operan a nombre propio. Devuelve null cuando hace falta iniciar sesión.
// ----------------------------------------------------------------------------
function operadorDe(req) {
  const sesion = sesionDe(req);
  if (sesion) {
    const { id_usuario, tipo_usuario, rol_bd } = sesion.actor;
    return { id: Number(id_usuario), tipo: tipo_usuario, rol: rol_bd };
  }
  const rol = rolDe(req);
  if (rol === 'rol_admin_bd' || rol === 'rol_institucion') return { id: null, tipo: null, rol };
  return null;
}

// ----------------------------------------------------------------------------
// Directorios públicos (CC-05 guías y comercios aliados)
// ----------------------------------------------------------------------------
exports.getDirectorioGuias = handleAsync(async (req, res) => {
  const result = await model.directorioGuias(req.query, rolDe(req));
  res.json({ ok: true, ...result });
});

exports.getDirectorioComercios = handleAsync(async (req, res) => {
  const result = await model.directorioComercios(req.query, rolDe(req));
  res.json({ ok: true, ...result });
});

// ----------------------------------------------------------------------------
// Servicios comerciales
// ----------------------------------------------------------------------------
exports.getServicios = handleAsync(async (req, res) => {
  const result = await model.listarServicios(req.query, rolDe(req));
  res.json({ ok: true, ...result });
});

// El comercio de la sesión crea servicios a su nombre; el administrador indica
// el comercio en id_usuario_comercio.
exports.postServicio = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op) return noAutorizado(res, 'Inicie sesión como comercio para publicar servicios.');
  const idComercio = op.id ?? req.body.id_usuario_comercio;
  const data = await model.crearServicio(req.body, idComercio, op.rol);
  res.status(201).json({ ok: true, ...data });
});

exports.putServicio = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op) return noAutorizado(res, 'Inicie sesión como comercio para modificar sus servicios.');
  const data = await model.actualizarServicio(req.params.codigo, req.body, op.id, op.rol);
  if (!data) return noEncontrado(res, 'No existe el servicio o no es suyo.');
  res.json({ ok: true, ...data });
});

exports.deleteServicio = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op) return noAutorizado(res, 'Inicie sesión como comercio para eliminar sus servicios.');
  const ok = await model.eliminarServicio(req.params.codigo, op.id, op.rol);
  if (!ok) return noEncontrado(res, 'No existe el servicio o no es suyo.');
  res.json({ ok: true, deleted: true });
});

// CC-09: servicios a lo largo de una ruta (?tipologia=&desde=)
exports.getServiciosEnRuta = handleAsync(async (req, res) => {
  const data = await model.serviciosEnRuta(req.params.id_ruta, req.query, rolDe(req));
  res.json({ ok: true, data });
});

// ----------------------------------------------------------------------------
// CRUD-06: Credenciales de acceso (pases digitales)
// ----------------------------------------------------------------------------
// El visitante ve sus pases; el administrador y la institución, todos.
exports.getCredenciales = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op) return noAutorizado(res, 'Inicie sesión para ver sus pases.');
  const idVisitante = op.tipo === 'Visitante' ? op.id : null;
  const result = await model.listarCredenciales(req.query, idVisitante, op.rol);
  res.json({ ok: true, ...result });
});

// Hitos que se pueden reservar con un pase (para el formulario de compra).
exports.getHitosConPase = handleAsync(async (req, res) => {
  const data = await model.listarHitosConPase(rolDe(req));
  res.json({ ok: true, data });
});

// Compra de un pase: siempre a nombre del visitante de la sesión.
exports.postCredencial = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op || op.id === null) return noAutorizado(res, 'Inicie sesión como visitante para comprar un pase.');
  const data = await model.emitirCredencial(op.id, req.body, op.rol);
  res.status(201).json({ ok: true, ...data });
});

exports.postCancelarCredencial = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op) return noAutorizado(res, 'Inicie sesión para cancelar un pase.');
  const idVisitante = op.tipo === 'Visitante' ? op.id : null;
  const data = await model.cancelarCredencial(req.params.codigo, idVisitante, op.rol);
  if (!data) return noEncontrado(res, 'No existe el pase.');
  res.json({ ok: true, ...data });
});

// Canje en el punto de acceso: lo hace el guía o comercio de la sesión.
exports.postCanjearCredencial = handleAsync(async (req, res) => {
  const op = operadorDe(req);
  if (!op || op.id === null) return noAutorizado(res, 'Inicie sesión como guía o comercio para canjear pases.');
  const data = await model.canjearCredencial(req.params.codigo, op.id, op.rol);
  res.json({ ok: true, ...data });
});

// CC-06: verificación del pase por su código.
exports.getVerificarCredencial = handleAsync(async (req, res) => {
  const data = await model.verificarCredencial(req.params.codigo, rolDe(req));
  if (!data) return noEncontrado(res, 'No existe un pase con ese código.');
  res.json({ ok: true, data });
});

exports.postVencerCredenciales = handleAsync(async (req, res) => {
  const data = await model.vencerCredenciales(rolDe(req));
  res.json({ ok: true, ...data });
});

// ----------------------------------------------------------------------------
// Reportes (JSON o CSV con ?format=csv)
// ----------------------------------------------------------------------------
exports.getReporteREP02 = handleAsync(async (req, res) => {
  const data = await model.obtenerReporteREP02(rolDe(req));
  if (req.query.format === 'csv') return sendCsv(res, 'REP02_redencion_credenciales.csv', data);
  res.json({ ok: true, data });
});

exports.getDetalleREP02 = handleAsync(async (req, res) => {
  const data = await model.obtenerDetalleREP02(rolDe(req));
  if (req.query.format === 'csv') return sendCsv(res, 'REP02_detalle_pases.csv', data);
  res.json({ ok: true, data });
});

exports.getReporteREP05 = handleAsync(async (req, res) => {
  const data = await model.obtenerReporteREP05(rolDe(req));
  if (req.query.format === 'csv') return sendCsv(res, 'REP05_monitoreo_comercios.csv', data);
  res.json({ ok: true, data });
});
