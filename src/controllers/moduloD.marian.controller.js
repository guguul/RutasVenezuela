/**
 * CAPA CONTROLADOR (MVC) — Módulo D: Experiencias, Incidencias, Prórrogas y Reseñas
 * Responsable / Autor: Marian Reverol (INFO-02012 — UCAB)
 */
const model = require('../models/moduloD.marian.model');
const { handleAsync, sendCsv } = require('./controllerUtils');

exports.getIncidencias = handleAsync(async (req, res) => {
  const result = await model.listarIncidencias(req.query);
  res.json({ ok: true, ...result });
});

exports.postIncidencia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_visitante';
  const data = await model.crearIncidencia(req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.getProrrogas = handleAsync(async (req, res) => {
  const data = await model.listarProrrogas(req.params.num_reporte);
  res.json({ ok: true, data });
});

exports.postProrroga = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const result = await model.solicitarProrroga({ ...req.body, num_reporte: req.params.num_reporte }, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postCerrarIncidencia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const result = await model.cerrarIncidenciaInstitucional(req.params.num_reporte, req.body.id_usuario_ente, pgRole);
  res.json({ ok: true, ...result });
});

exports.getExperiencias = handleAsync(async (req, res) => {
  const data = await model.listarExperiencias();
  res.json({ ok: true, data });
});

exports.postExperiencia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_comercio';
  const data = await model.crearExperiencia(req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.deleteExperiencia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_comercio';
  const { titulo_exp, fecha_activacion } = req.body;
  const ok = await model.eliminarExperiencia(titulo_exp, fecha_activacion, pgRole);
  if (!ok) return res.status(404).json({ ok: false, error: { message: 'Experiencia no encontrada' } });
  res.json({ ok: true, deleted: true });
});

exports.getExperienciasCC07 = handleAsync(async (req, res) => {
  const data = await model.listarExperienciasCC07();
  res.json({ ok: true, data });
});

exports.getEvaluaciones = handleAsync(async (req, res) => {
  const data = await model.listarEvaluaciones();
  res.json({ ok: true, data });
});

exports.postEvaluacion = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_visitante';
  const data = await model.crearEvaluacion(req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.getEvaluacionesCC08 = handleAsync(async (req, res) => {
  const data = await model.listarEvaluacionesCC08();
  res.json({ ok: true, data });
});

exports.getResumenReputacion = handleAsync(async (req, res) => {
  const data = await model.obtenerResumenReputacion(req.params.tipo, req.params.id);
  res.json({ ok: true, data });
});

exports.getReporteREP03 = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || null;
  const data = await model.obtenerReporteREP03(pgRole);
  if (req.query.format === 'csv') return sendCsv(res, 'REP03_rendimiento_experiencias.csv', data);
  res.json({ ok: true, data });
});

exports.getReporteREP04 = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || null;
  const data = await model.obtenerReporteREP04(pgRole);
  if (req.query.format === 'csv') return sendCsv(res, 'REP04_semaforo_incidencias.csv', data);
  res.json({ ok: true, data });
});
