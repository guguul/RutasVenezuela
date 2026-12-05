/**
 * CAPA CONTROLADOR (MVC) — Módulo C: Actores, Credenciales y Servicios
 * Responsable / Autor: Javier Bonilla (INFO-02012 — UCAB)
 */
const model = require('../models/moduloC.javier.model');
const { handleAsync, sendCsv } = require('./controllerUtils');

exports.getUsuarios = handleAsync(async (req, res) => {
  const result = await model.listarUsuarios(req.query);
  res.json({ ok: true, ...result });
});

exports.postVisitante = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.registrarVisitante(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postGuia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.registrarGuia(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postComercio = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.registrarComercio(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postInstitucion = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const result = await model.registrarInstitucion(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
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
