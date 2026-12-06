// Rutas del Modulo D - Marian Reverol
const express = require('express');
const controladorD = require('../controllers/moduloD.marian.controller');

const rutasModuloD = express.Router();

// Incidencias y prorrogas (CRUD-08)
rutasModuloD.get('/catalogos', controladorD.getCatalogos);
rutasModuloD.get('/incidencias', controladorD.getIncidencias);
rutasModuloD.post('/incidencias', controladorD.postIncidencia);
rutasModuloD.get('/incidencias/:num_reporte/prorrogas', controladorD.getProrrogas);
rutasModuloD.post('/incidencias/:num_reporte/prorrogas', controladorD.postProrroga);
rutasModuloD.post('/incidencias/:num_reporte/cerrar', controladorD.postCerrarIncidencia);

// Experiencias promocionales (CRUD-07 y CC-07)
rutasModuloD.get('/experiencias', controladorD.getExperiencias);
rutasModuloD.post('/experiencias', controladorD.postExperiencia);
rutasModuloD.delete('/experiencias', controladorD.deleteExperiencia);
rutasModuloD.get('/experiencias-cc07', controladorD.getExperienciasCC07);

// Evaluaciones y resumen de reputacion (CRUD-09 y CC-08)
rutasModuloD.get('/evaluaciones', controladorD.getEvaluaciones);
rutasModuloD.post('/evaluaciones', controladorD.postEvaluacion);
rutasModuloD.get('/evaluaciones-cc08', controladorD.getEvaluacionesCC08);
rutasModuloD.get('/reputacion/:tipo/:id', controladorD.getResumenReputacion);

// Reportes
rutasModuloD.get('/reportes/rep03', controladorD.getReporteREP03);
rutasModuloD.get('/reportes/rep04', controladorD.getReporteREP04);

module.exports = rutasModuloD;
