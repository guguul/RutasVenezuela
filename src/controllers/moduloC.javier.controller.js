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
  const result = await model.registrarVisitante(req.body);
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
  const result = await model.emitirCredencial(req.body);
  res.status(201).json({ ok: true, ...result });
});

exports.postRevocarCredencial = handleAsync(async (req, res) => {
  const result = await model.revocarCredencial(req.params.id);
  res.json({ ok: true, ...result });
});

exports.getVerificarCredencialCC06 = handleAsync(async (req, res) => {
  const data = await model.verificarCredencialCC06(req.params.token);
  res.json({ ok: true, data });
});

exports.getReporteREP02 = handleAsync(async (req, res) => {
  const data = await model.obtenerReporteREP02();
  if (req.query.format === 'csv') return sendCsv(res, 'REP02_redencion_credenciales.csv', data);
  res.json({ ok: true, data });
});

exports.getReporteREP05 = handleAsync(async (req, res) => {
  const data = await model.obtenerReporteREP05();
  if (req.query.format === 'csv') return sendCsv(res, 'REP05_monitoreo_comercios.csv', data);
  res.json({ ok: true, data });
});
