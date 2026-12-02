/**
 * RUTAS EXPRESS (MVC) — Módulo C (Javier Bonilla)
 */
const express = require('express');
const ctrl = require('../controllers/moduloC.javier.controller');

const router = express.Router();

router.get('/usuarios', ctrl.getUsuarios);
router.post('/visitantes', ctrl.postVisitante);
router.post('/guias', ctrl.postGuia);
router.post('/comercios', ctrl.postComercio);
router.post('/instituciones', ctrl.postInstitucion);
router.get('/guias/directorio-cc05', ctrl.getGuiasCC05);

router.get('/credenciales', ctrl.getCredenciales);
router.post('/credenciales/emitir', ctrl.postEmitirCredencial);
router.post('/credenciales/:id/revocar', ctrl.postRevocarCredencial);
router.get('/credenciales/verificar-cc06/:token', ctrl.getVerificarCredencialCC06);

router.get('/servicios', ctrl.getServicios);
router.post('/servicios', ctrl.postServicio);
router.delete('/servicios/:id', ctrl.deleteServicio);

router.get('/reportes/rep02', ctrl.getReporteREP02);
router.get('/reportes/rep05', ctrl.getReporteREP05);

module.exports = router;
