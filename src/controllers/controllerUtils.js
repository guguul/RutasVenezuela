/**
 * UTILIDAD COMPARTIDA DE CONTROLADORES (MVC)
 * Evita duplicación de manejo de errores PostgreSQL y exportación CSV.
 */
const { mapPgError } = require('../config/db');

function handleAsync(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (err) {
      const mapped = mapPgError(err);
      res.status(mapped.status).json({
        ok: false,
        error: mapped
      });
    }
  };
}

function sendCsv(res, filename, rows) {
  if (!rows || !rows.length) {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.send('');
  }
  const headers = Object.keys(rows[0]);
  const escape = (v) => {
    const str = v === null || v === undefined ? '' : String(v);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.join(','),
    ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))
  ].join('\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.send(csv);
}

module.exports = { handleAsync, sendCsv };
