/**
 * APLICACIÓN EXPRESS (MVC) — RutasVenezuela
 * Separa explícitamente Capa Modelo, Capa Controlador y Capa Vista estática.
 */
const path = require('path');
const express = require('express');
const cors = require('cors');
const apiRoutes = require('./routes');

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Capa Vista (Frontend MVC), Leaflet local y Mockups de Entrega 1
app.use('/', express.static(path.join(__dirname, '..', 'public')));
app.use('/vendor/leaflet', express.static(path.join(__dirname, '..', 'node_modules', 'leaflet', 'dist')));
app.use('/mockups', express.static(path.join(__dirname, '..', 'mockups_entrega_1')));

// Capa Controlador / API REST por Módulos (Gabriel, Javier, Marian)
app.use('/api', apiRoutes);

// Fallback SPA MVC hacia la Vista principal
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'src', 'views', 'index.html'));
});

module.exports = app;
