# RutasVenezuela — Plataforma Turística, Patrimonial y Multimodal (UCAB INFO-02012)

Repositorio oficial del proyecto **RutasVenezuela** (*Cátedra de Sistemas de Bases de Datos — Dra. Marlene Goncalves*), consolidando los artefactos de la **Entrega 1** (Modelado ERE, LPO, Modelo Relacional y Mockups) y la **Entrega 2** (Normalización 1FN–BCNF, DDL/PL-pgSQL en PostgreSQL 16, Seguridad Total RBAC, Datos Semánticos y Aplicación Web MVC).

## Equipo y Responsabilidad Modular
* **Gabriel** *(Líder Técnico — Módulos A y B)*: Territorio, Hitos Patrimoniales, Eventos, Horarios, Puntos RA 3D, Rutas 7A, Secuencias XOR, Paradas Multimodales y Red Vial (`19 tablas`, `RE-01` a `RE-15`, `3 SPs`, `11 Funciones / 2 de negocio`, `CC-01`..`CC-04`, `REP-01`), Consola SQL tabular (`src/views/index.html`) y Frontend Visual conectado en vivo con **Mapa Real de Venezuela (Leaflet)** y **Visor RA 3D WebRTC** en `/mockups/rutas_venezuela_mockups.html`.
* **Javier Bonilla** *(Módulo C y Seguridad Total)*: Actores 7A (`USUARIO` + 4 subclases, contraseñas bcrypt e inicio de sesión), `GUIA_IDIOMA`, `GUIA_ESPECIALIDAD`, Servicios Comerciales, Pases Digitales y Seguridad RBAC (`9 tablas`, `RL-C01` a `RL-C10`, `10 SPs`, `9 Funciones / 4 de negocio`, `6 Roles / 5 Cuentas LOGIN`, `CC-05`, `CC-06`, `CC-09`, `REP-02` + detalle, `REP-05`). Documentación: `docs/entrega_2/Documentacion_Tecnica_Modulo_C_Javier_Bonilla.md`.
* **Marian Reverol** *(Módulo D)*: Experiencias Promocionales (clave compuesta `{titulo_exp, fecha_activacion}`), Incidencias XOR, Entidad Débil `PRORROGA` y Evaluaciones Antifraude (`4 tablas`, `RL-D01` a `RL-D05`, `2 SPs`, `4 Funciones / 1 de negocio`, `CC-07`..`CC-08`, `REP-03`, `REP-04`).

## Estructura del Repositorio (Arquitectura MVC)
```text
RutasVenezuela/
├── database/
│   ├── entrega_1/               # Diagramas ERE (XML, Draw.io, PDF, PNG)
│   └── entrega_2/sql/           # Scripts PostgreSQL 00 al 11 (DDL, Triggers, SPs, RBAC, Datos, Pruebas)
├── docs/
│   ├── entrega_1/               # Documentación consolidada Entrega 1
│   └── entrega_2/               # Planificación, Normalización Formal 1FN-BCNF y Documentación Técnica
├── mockups_entrega_1/           # Frontend Visual Airbnb + Mapa Real VE + Visor RA 3D en vivo (PostgreSQL 16)
├── src/
│   ├── config/db.js             # Pool PostgreSQL y manejo de SQLSTATE (P0001, 23505, 23514, 42501)
│   ├── models/                  # Capa Modelo MVC (moduloAB.gabriel, moduloC.javier, moduloD.marian)
│   ├── controllers/             # Capa Controlador MVC (paginado, ordenamiento dinámico, CSV)
│   ├── routes/                  # Enrutadores Express modulares
│   ├── views/                   # Plantilla HTML consola tabular SQL/RBAC MVC (/)
│   └── app.js                   # Configuración Express
├── public/                      # Capa Vista Consola DB + motores reutilizables MapVenezuela/ArViewer
├── server.js                    # Punto de entrada Node.js
└── package.json
```

## Despliegue Rápido en Cualquier Máquina (Pull + PostgreSQL + MVC)
1. **Clonar e instalar dependencias:**
   ```bash
   git clone https://github.com/guguul/RutasVenezuela.git
   cd RutasVenezuela
   npm install
   cp .env.example .env
   ```
2. **Desplegar Base de Datos en PostgreSQL 16:**
   ```bash
   createdb -U postgres rutas_venezuela
   cd database/entrega_2/sql
   psql -U postgres -d rutas_venezuela -f 00_master_rutas_venezuela.sql
   ```
   *(Crea las **32 tablas**, **16 índices B+**, **15 Stored Procedures**, **24 Funciones**, **33 Triggers PL/pgSQL**, **6 Roles / 5 Cuentas RBAC**, puebla las **32 tablas** y ejecuta las pruebas de verificación en vivo).*
3. **Iniciar Aplicación Web MVC:**
   ```bash
   npm start
   ```
   * **Consola Tabular OLTP y RBAC (PostgreSQL):** `http://localhost:3000` (CRUDs completos de las 32 tablas, formularios etiquetados y selector de rol PostgreSQL en vivo).
   * **Frontend Visual Interactivo (Mockups en Vivo):** `http://localhost:3000/mockups/rutas_venezuela_mockups.html` (Mapa Real de Venezuela en Leaflet, Ficha `CC-01` dinámica al hacer clic en cualquier hito, Visor RA 3D WebRTC `CC-03` y 11 vistas conectadas en vivo a PostgreSQL).

## Guía Completa de Instalación, Navegación por Integrante y Defensa
* Ver guía paso a paso en Markdown: [GUIA_EQUIPO_EJECUCION_Y_DEFENSA.md](./GUIA_EQUIPO_EJECUCION_Y_DEFENSA.md)
* Ver guía formal en Word: `docs/entrega_2/Guia_Paso_a_Paso_Instalacion_y_Defensa_Equipo.docx`
