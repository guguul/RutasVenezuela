/**
 * CAPA CONTROLADOR (MVC) — Módulos A y B
 * Responsable / Autor: Gabriel (INFO-02012 — UCAB)
 */
const model = require('../models/moduloAB.gabriel.model');
const { handleAsync, sendCsv } = require('./controllerUtils');

exports.getHitos = handleAsync(async (req, res) => {
  const result = await model.listarHitos(req.query);
  res.json({ ok: true, ...result });
});

exports.postHito = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const result = await model.registrarHitoConHorario(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.patchHitoEstado = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const row = await model.actualizarEstadoHito(req.params.id, req.body.estado_op, pgRole);
  if (!row) return res.status(404).json({ ok: false, error: { message: 'Hito no encontrado' } });
  res.json({ ok: true, data: row });
});

exports.deleteHitoLogico = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const row = await model.actualizarEstadoHito(req.params.id, 'Cerrado permanente', pgRole);
  if (!row) return res.status(404).json({ ok: false, error: { message: 'Hito no encontrado' } });
  res.json({ ok: true, data: row });
});

exports.getAnclajesRA = handleAsync(async (req, res) => {
  const data = await model.listarAnclajesRA(req.query.id_hito);
  res.json({ ok: true, data });
});

exports.postAnclajeRA = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const data = await model.crearAnclajeRA(req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.deleteAnclajeRA = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_admin_bd';
  const deleted = await model.eliminarAnclajeRA(req.params.id_hito, req.params.num_anclaje, pgRole);
  if (!deleted) return res.status(404).json({ ok: false, error: { message: 'Anclaje no encontrado' } });
  res.json({ ok: true, deleted: true });
});

exports.getProyeccion3D = handleAsync(async (req, res) => {
  const data = await model.consultarProyeccionRA3D(req.query);
  res.json({ ok: true, data });
});

exports.getRutas = handleAsync(async (req, res) => {
  const result = await model.listarRutas(req.query);
  res.json({ ok: true, ...result });
});

exports.getSecuenciaRuta = handleAsync(async (req, res) => {
  const data = await model.obtenerSecuenciaRuta(req.params.id);
  res.json({ ok: true, data });
});

exports.postEscalaSecuencia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_guia';
  const data = await model.agregarEscalaSecuencia(req.params.id, req.body, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.getRutasAccesibles = handleAsync(async (req, res) => {
  const { cod_estado = 'DC', nombre_mun = 'Libertador', duracion_max = 150 } = req.query;
  const data = await model.recomendarRutasAccesibles(cod_estado, nombre_mun, duracion_max);
  res.json({ ok: true, data });
});

exports.postRutaFija = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_guia';
  const result = await model.crearRutaFijaInicial(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.postRutaDinamica = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_guia';
  const result = await model.crearRutaDinamicaInicial(req.body, pgRole);
  res.status(201).json({ ok: true, ...result });
});

exports.getFichaHitoCC01 = handleAsync(async (req, res) => {
  const data = await model.obtenerFichaHitoCC01(req.params.id);
  if (!data) return res.status(404).json({ ok: false, error: { message: 'Hito no encontrado' } });
  res.json({ ok: true, data });
});

exports.getVias = handleAsync(async (req, res) => {
  const data = await model.listarVias();
  res.json({ ok: true, data });
});

exports.postModoVia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const data = await model.asignarModoVia(req.params.id, req.body.modo_transporte, pgRole);
  res.status(201).json({ ok: true, data });
});

exports.patchCondicionVia = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || 'rol_institucion';
  const data = await model.actualizarCondicionVia(req.params.id, req.body.tipo_condicion, pgRole);
  res.json({ ok: true, data });
});

exports.getParadas = handleAsync(async (req, res) => {
  const data = await model.listarParadas();
  res.json({ ok: true, data });
});

exports.getParadasOperativasCC04 = handleAsync(async (req, res) => {
  const data = await model.consultarParadasOperativasCC04(req.params.id);
  res.json({ ok: true, data });
});

exports.getReporteREP01 = handleAsync(async (req, res) => {
  const pgRole = req.headers['x-pg-role'] || null;
  const data = await model.obtenerReporteREP01(pgRole);
  if (req.query.format === 'csv') return sendCsv(res, 'REP01_matriz_intermodalidad.csv', data);
  res.json({ ok: true, data });
});

exports.getCatalogos = handleAsync(async (req, res) => {
  const data = await model.obtenerCatalogosTerritorio();
  res.json({ ok: true, data });
});
