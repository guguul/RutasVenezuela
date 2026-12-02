-- ============================================================================
-- PROYECTO: RutasVenezuela — Plataforma de Rutas Turísticas y Culturales
-- CÁTEDRA: Sistemas de Bases de Datos (INFO-02012) - UCAB
-- PROFESORA: Dra. Marlene Goncalves
-- ARCHIVO: 00_master_rutas_venezuela.sql
-- DESCRIPCIÓN: Script maestro de orquestación para PostgreSQL (psql).
--              Ejecuta en orden estricto de dependencias la limpieza, DDL,
--              triggers PL/pgSQL, seguridad RBAC, datos de prueba y consultas.
-- EQUIPO Y AUTORÍA MODULAR:
--   * Gabriel        : Módulos A y B (Scripts 02, 05 y CC-01..CC-04, REP-01)
--   * Javier Bonilla : Módulo C     (Scripts 03, 06, 08 y CC-05..CC-06, REP-02)
--   * Marian Reverol : Módulo D     (Scripts 04, 07 y CC-07..CC-08, REP-03..04)
-- USO EN PSQL:
--   psql -U postgres -d postgres -f 00_master_rutas_venezuela.sql
-- ============================================================================

\set ON_ERROR_STOP on
\encoding UTF8

\echo '>>> [1/10] Limpiando esquema previo (01_drop_schema.sql)...'
\i 01_drop_schema.sql

\echo '>>> [2/10] Creando tablas Módulos A y B — Gabriel (02_ddl_tablas_modulo_ab_gabriel.sql)...'
\i 02_ddl_tablas_modulo_ab_gabriel.sql

\echo '>>> [3/10] Creando tablas Módulo C — Javier Bonilla (03_ddl_tablas_modulo_c_javier.sql)...'
\i 03_ddl_tablas_modulo_c_javier.sql

\echo '>>> [4/10] Creando tablas Módulo D — Marian Reverol (04_ddl_tablas_modulo_d_marian.sql)...'
\i 04_ddl_tablas_modulo_d_marian.sql

\echo '>>> [5/10] Instalando Triggers PL/pgSQL Módulos A y B — Gabriel...'
\i 05_triggers_plpgsql_modulo_ab_gabriel.sql

\echo '>>> [6/10] Instalando Triggers PL/pgSQL Módulo C — Javier Bonilla...'
\i 06_triggers_plpgsql_modulo_c_javier.sql

\echo '>>> [7/10] Instalando Triggers PL/pgSQL Módulo D — Marian Reverol...'
\i 07_triggers_plpgsql_modulo_d_marian.sql

\echo '>>> [8/10] Configurando Seguridad Lógica RBAC e Índices B+...'
\i 08_seguridad_rbac_e_indices.sql

\echo '>>> [9/10] Cargando datos de prueba realistas de Venezuela...'
\i 09_datos_prueba_venezuela.sql

\echo '>>> [10/11] Creando vistas de reportes REP-01..05 y ejecutando CC-01..08...'
\i 10_consultas_complejas_y_reportes.sql

\echo '>>> [11/11] Ejecutando suite de verificación en vivo de Triggers y SPs...'
\i 11_pruebas_triggers_y_crud_en_vivo.sql

\echo '>>> INSTALACIÓN Y VERIFICACIÓN COMPLETADAS EXITOSAMENTE.'
