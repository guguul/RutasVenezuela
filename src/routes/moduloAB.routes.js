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
router.delete('/hitos/:id', ctrl.deleteHitoLogico);
router.get('/hitos/paradas-inmediatas', ctrl.getParadasInmediatas);
router.post('/hitos/paradas-inmediatas', ctrl.postParadaInmediata);
router.get('/hitos/:id/ficha-cc01', ctrl.getFichaHitoCC01);
router.post('/hitos/:id/horarios', ctrl.postHorarioHito);
router.post('/hitos/:id/categorias', ctrl.postCategoriaHito);

router.get('/horarios', ctrl.getHorarios);
router.get('/eventos', ctrl.getEventos);
router.post('/eventos', ctrl.postEvento);

router.get('/ra/recursos', ctrl.getRecursos3D);
router.post('/ra/recursos', ctrl.postRecurso3D);
router.get('/ra/anclajes', ctrl.getAnclajesRA);
router.post('/ra/anclajes', ctrl.postAnclajeRA);
router.delete('/ra/anclajes/:id_hito/:num_anclaje', ctrl.deleteAnclajeRA);
router.get('/ra/proyeccion-cc03', ctrl.getProyeccion3D);

router.get('/rutas', ctrl.getRutas);
router.get('/rutas/accesibles-cc02', ctrl.getRutasAccesibles);
router.get('/rutas/:id/secuencia', ctrl.getSecuenciaRuta);
router.post('/rutas/:id/secuencia', ctrl.postEscalaSecuencia);
router.post('/rutas/fija', ctrl.postRutaFija);
router.post('/rutas/dinamica', ctrl.postRutaDinamica);
router.get('/rutas/:id/paradas-cc04', ctrl.getParadasOperativasCC04);

router.get('/vias', ctrl.getVias);
router.post('/vias', ctrl.postVia);
router.get('/vias/conexiones', ctrl.getConexionesViales);
router.post('/vias/conexiones', ctrl.postConexionVial);
router.post('/vias/:id/modos', ctrl.postModoVia);
router.patch('/vias/:id/condicion', ctrl.patchCondicionVia);
router.get('/paradas', ctrl.getParadas);
router.patch('/paradas/:cod_terminal/estado', ctrl.patchParadaEstado);

router.get('/reportes/rep01', ctrl.getReporteREP01);

module.exports = router;
