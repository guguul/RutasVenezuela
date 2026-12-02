/**
 * PUNTO DE ENTRADA DEL SERVIDOR — RutasVenezuela (INFO-02012 UCAB)
 */
require('dotenv').config();
const app = require('./src/app');

const PORT = Number(process.env.PORT || 3000);

app.listen(PORT, () => {
  console.log(`RutasVenezuela MVC activo en http://localhost:${PORT}`);
});
