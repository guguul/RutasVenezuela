/**
 * RUTAS EXPRESS (MVC) — Módulos A y B (Gabriel)
 */
const express = require('express');
const ctrl = require('../controllers/moduloAB.gabriel.controller');

const router = express.Router();

router.get('/catalogos', ctrl.getCatalogos);
router.get('/hitos', ctrl.getHitos);
router.post('/hitos', ctrl.postHito);
router.patch('/hitos/:id/estado', ctrl.patchHitoEstado);
router.get('/hitos/:id/ficha-cc01', ctrl.getFichaHitoCC01);

router.get('/ra/anclajes', ctrl.getAnclajesRA);
router.post('/ra/anclajes', ctrl.postAnclajeRA);
router.get('/ra/proyeccion-cc03', ctrl.getProyeccion3D);

router.get('/rutas', ctrl.getRutas);
router.post('/rutas/fija', ctrl.postRutaFija);
router.get('/rutas/accesibles-cc02', ctrl.getRutasAccesibles);

router.get('/reportes/rep01', ctrl.getReporteREP01);

module.exports = router;
