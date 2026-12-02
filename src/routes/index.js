/**
 * ENRUTADOR PRINCIPAL API (MVC) — RutasVenezuela
 */
const express = require('express');
const { pool } = require('../config/db');
const moduloABRoutes = require('./moduloAB.routes');
const moduloCRoutes = require('./moduloC.routes');
const moduloDRoutes = require('./moduloD.routes');

const router = express.Router();

router.get('/health', async (req, res) => {
  try {
    const r = await pool.query('SELECT current_database() AS db, current_user AS usuario, NOW() AS hora');
    res.json({ ok: true, postgresql: r.rows[0] });
  } catch (err) {
    res.status(503).json({ ok: false, message: 'PostgreSQL no conectado', detail: err.message });
  }
});

router.use('/modulo-ab', moduloABRoutes);
router.use('/modulo-c', moduloCRoutes);
router.use('/modulo-d', moduloDRoutes);

module.exports = router;
