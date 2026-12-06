/**
 * RUTAS EXPRESS (MVC) — Módulo C (Javier Bonilla)
 */
const express = require('express');
const ctrl = require('../controllers/moduloC.javier.controller');

const router = express.Router();

// Sesión de los actores (login con fn_autenticar_actor)
router.post('/sesion', ctrl.postSesion);
router.get('/sesion', ctrl.getSesion);
router.delete('/sesion', ctrl.deleteSesion);

// CRUD-05: padrón de actores
router.get('/usuarios', ctrl.getUsuarios);
router.get('/usuarios/:id', ctrl.getUsuario);
router.put('/usuarios/:id', ctrl.putUsuario);
router.patch('/usuarios/:id/estado', ctrl.patchEstadoCuenta);
router.patch('/usuarios/:id/clave', ctrl.patchClave);
router.delete('/usuarios/:id', ctrl.deleteUsuario);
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
