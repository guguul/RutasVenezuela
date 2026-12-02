/**
 * RUTAS EXPRESS (MVC) — Módulo D (Marian Reverol)
 */
const express = require('express');
const ctrl = require('../controllers/moduloD.marian.controller');

const router = express.Router();

router.get('/incidencias', ctrl.getIncidencias);
router.post('/incidencias', ctrl.postIncidencia);
router.get('/incidencias/:num_reporte/prorrogas', ctrl.getProrrogas);
router.post('/incidencias/:num_reporte/prorrogas', ctrl.postProrroga);
router.post('/incidencias/:num_reporte/cerrar', ctrl.postCerrarIncidencia);

router.get('/experiencias', ctrl.getExperiencias);
router.post('/experiencias', ctrl.postExperiencia);
router.delete('/experiencias', ctrl.deleteExperiencia);
router.get('/experiencias-cc07', ctrl.getExperienciasCC07);

router.get('/evaluaciones', ctrl.getEvaluaciones);
router.post('/evaluaciones', ctrl.postEvaluacion);
router.get('/evaluaciones-cc08', ctrl.getEvaluacionesCC08);
router.get('/reputacion/:tipo/:id', ctrl.getResumenReputacion);

router.get('/reportes/rep03', ctrl.getReporteREP03);
router.get('/reportes/rep04', ctrl.getReporteREP04);

module.exports = router;
