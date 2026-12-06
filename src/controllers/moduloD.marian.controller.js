// Controlador del Modulo D - Marian Reverol
// Conecta las rutas HTTP con las consultas del modelo

const modeloD = require('../models/moduloD.marian.model');
const { handleAsync, sendCsv } = require('./controllerUtils');

// Incidencias y prorrogas
exports.getCatalogos = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const data = await modeloD.obtenerCatalogosModuloD(rolPg);
  res.json({ ok: true, data });
});

exports.getIncidencias = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const resultado = await modeloD.listarIncidencias(req.query, rolPg);
  res.json({ ok: true, ...resultado });
});

exports.postIncidencia = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_visitante';
  const creada = await modeloD.crearIncidencia(req.body, rolPg);
  res.status(201).json({ ok: true, data: creada });
});

exports.getProrrogas = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const listaProrrogas = await modeloD.listarProrrogas(req.params.num_reporte, rolPg);
  res.json({ ok: true, data: listaProrrogas });
});

exports.postProrroga = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_institucion';
  const cuerpoProrroga = { ...req.body, num_reporte: req.params.num_reporte };
  const resultado = await modeloD.solicitarProrroga(cuerpoProrroga, rolPg);
  res.status(201).json({ ok: true, ...resultado });
});

exports.postCerrarIncidencia = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_institucion';
  const resultado = await modeloD.cerrarIncidenciaInstitucional(
    req.params.num_reporte,
    req.body.id_usuario_ente,
    rolPg
  );
  res.json({ ok: true, ...resultado });
});

// Experiencias promocionales
exports.getExperiencias = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const listaExp = await modeloD.listarExperiencias(rolPg);
  res.json({ ok: true, data: listaExp });
});

exports.postExperiencia = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_comercio';
  const nuevaExp = await modeloD.crearExperiencia(req.body, rolPg);
  res.status(201).json({ ok: true, data: nuevaExp });
});

exports.deleteExperiencia = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_comercio';
  const { titulo_exp, fecha_activacion } = req.body;
  const eliminada = await modeloD.eliminarExperiencia(titulo_exp, fecha_activacion, rolPg);

  if (!eliminada) {
    return res.status(404).json({ ok: false, error: { message: 'Experiencia no encontrada' } });
  }
  res.json({ ok: true, deleted: true });
});

exports.getExperienciasCC07 = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const vigentes = await modeloD.listarExperienciasCC07(rolPg);
  res.json({ ok: true, data: vigentes });
});

// Evaluaciones y reputacion
exports.getEvaluaciones = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const listaEval = await modeloD.listarEvaluaciones(rolPg);
  res.json({ ok: true, data: listaEval });
});

exports.postEvaluacion = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || 'rol_visitante';
  const nuevaEval = await modeloD.crearEvaluacion(req.body, rolPg);
  res.status(201).json({ ok: true, data: nuevaEval });
});

exports.getEvaluacionesCC08 = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const ranking = await modeloD.listarEvaluacionesCC08(rolPg);
  res.json({ ok: true, data: ranking });
});

exports.getResumenReputacion = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const resumen = await modeloD.obtenerResumenReputacion(req.params.tipo, req.params.id, rolPg);
  res.json({ ok: true, data: resumen });
});

// Reportes REP-03 y REP-04 (con descarga CSV opcional)
exports.getReporteREP03 = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const filas = await modeloD.obtenerReporteREP03(rolPg);

  if (req.query.format === 'csv') {
    return sendCsv(res, 'REP03_rendimiento_experiencias.csv', filas);
  }
  res.json({ ok: true, data: filas });
});

exports.getReporteREP04 = handleAsync(async (req, res) => {
  const rolPg = req.headers['x-pg-role'] || null;
  const filas = await modeloD.obtenerReporteREP04(rolPg);

  if (req.query.format === 'csv') {
    return sendCsv(res, 'REP04_semaforo_incidencias.csv', filas);
  }
  res.json({ ok: true, data: filas });
});
