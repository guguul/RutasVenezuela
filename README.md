# RutasVenezuela — Plataforma Turística, Patrimonial y Multimodal (UCAB INFO-02012)

Repositorio oficial del proyecto **RutasVenezuela** (*Cátedra de Sistemas de Bases de Datos — Dra. Marlene Goncalves*), consolidando los artefactos de la **Entrega 1** (Modelado ERE, LPO, Modelo Relacional y Mockups) y la **Entrega 2** (Normalización 1FN–BCNF, DDL/PL-pgSQL en PostgreSQL 16, Seguridad RBAC, Datos Semánticos y Aplicación Web MVC).

## Equipo y Responsabilidad Modular
* **Gabriel** *(Líder Técnico — Módulos A y B)*: Territorio, Hitos Patrimoniales, Realidad Aumentada 3D, Rutas 7A, Secuencias XOR, Paradas Multimodales y Red Vial (`19 tablas`, `RE-01` a `RE-15`, `CC-01`..`CC-04`, `REP-01`).
* **Javier Bonilla** *(Módulo C y Seguridad Total)*: Actores 7A (`USUARIO` + 4 subclases), Credenciales SHA-256, Servicios Comerciales y Seguridad RBAC (`7 tablas`, `RL-C01` a `RL-C05`, `CC-05`..`CC-06`, `REP-02`, `REP-05`).
* **Marian Reverol** *(Módulo D)*: Experiencias Promocionales, Incidencias XOR, Entidad Débil `PRORROGA` y Evaluaciones Antifraude (`4 tablas`, `RL-D01` a `RL-D05`, `CC-07`..`CC-08`, `REP-03`, `REP-04`).

## Estructura del Repositorio (Arquitectura MVC)
```text
RutasVenezuela/
├── database/
│   ├── entrega_1/               # Diagramas ERE (XML, Draw.io, PDF, PNG)
│   └── entrega_2/sql/           # Scripts PostgreSQL 00 al 11 (DDL, Triggers, SPs, RBAC, Datos, Pruebas)
├── docs/
│   ├── entrega_1/               # Documentación consolidada Entrega 1
│   └── entrega_2/               # Planificación, Normalización Formal 1FN-BCNF y Documentación Técnica
├── mockups_entrega_1/           # Prototipo interactivo HTML5 y capturas HD
├── src/
│   ├── config/db.js             # Pool PostgreSQL y manejo de SQLSTATE (P0001, 23505, 23514, 42501)
│   ├── models/                  # Capa Modelo MVC (moduloAB.gabriel, moduloC.javier, moduloD.marian)
│   ├── controllers/             # Capa Controlador MVC (paginado, ordenamiento dinámico, CSV)
│   ├── routes/                  # Enrutadores Express modulares
│   ├── views/                   # Plantilla HTML principal MVC
│   └── app.js                   # Configuración Express
├── public/                      # Capa Vista Frontend (CSS + JS modular por integrante)
├── server.js                    # Punto de entrada Node.js
└── package.json
```

## Despliegue Rápido
1. **Base de datos PostgreSQL 16:**
   ```bash
   createdb -U postgres rutas_venezuela
   cd database/entrega_2/sql
   psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
   ```
2. **Aplicación Web MVC:**
   ```bash
   cp .env.example .env
   npm install
   npm start
   ```
   Abrir `http://localhost:3000` en el navegador.
