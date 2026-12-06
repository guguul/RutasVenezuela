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

// Directorios públicos
router.get('/guias/directorio', ctrl.getDirectorioGuias);
router.get('/comercios/directorio', ctrl.getDirectorioComercios);

// Servicios comerciales y CC-09
router.get('/servicios', ctrl.getServicios);
router.post('/servicios', ctrl.postServicio);
router.put('/servicios/:codigo', ctrl.putServicio);
router.delete('/servicios/:codigo', ctrl.deleteServicio);
router.get('/rutas/:id_ruta/servicios', ctrl.getServiciosEnRuta);

// CRUD-06: credenciales de acceso (pases) y CC-06
router.get('/credenciales', ctrl.getCredenciales);
router.post('/credenciales', ctrl.postCredencial);
router.get('/hitos/con-pase', ctrl.getHitosConPase);
router.post('/credenciales/vencer', ctrl.postVencerCredenciales);
router.get('/credenciales/:codigo/verificar', ctrl.getVerificarCredencial);
router.post('/credenciales/:codigo/cancelar', ctrl.postCancelarCredencial);
router.post('/credenciales/:codigo/canjear', ctrl.postCanjearCredencial);

// Reportes
router.get('/reportes/rep02', ctrl.getReporteREP02);
router.get('/reportes/rep02/detalle', ctrl.getDetalleREP02);
router.get('/reportes/rep05', ctrl.getReporteREP05);

module.exports = router;
