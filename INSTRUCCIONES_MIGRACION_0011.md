# Migración 0011 — Fichada manual, filtros múltiples y excepciones por proceso

**Aplicar después de la 0010.** Archivo: `0011_jornadas_fichada_manual_y_filtros.sql` (idempotente). Pegarlo completo en el SQL Editor de Supabase y ejecutar. Luego desplegar el código web.

## Qué agrega
- Tabla `fichadas_manuales` (auditada). Las fichadas manuales **solo** alimentan el módulo Jornadas (lista del día, panel por período y exportaciones a Excel). **No** se usan en Conciliación, solicitudes ni ranking.
- `rpc_jornadas_dia` con filtros múltiples (AUSENTES, TARDE, SOBREPASAN, NO_CUMPLEN, SIN_SALIDA, SIN_ENTRADA, INCOMPLETAS, FUERA_JORNADA, EXTRA, ADELANTO, MANUAL) en modo «cualquiera» o «todos a la vez».
- `rpc_fichada_manual`, `rpc_fichada_manual_evento`, `rpc_quitar_fichadas_manuales` (permiso «Gestionar Jornadas», limitado al alcance del usuario).
- Excepciones por fechas: ahora también por **proceso** y con varios empleados/sectores/procesos a la vez (`rpc_guardar_excepciones_turno`, todo o nada). Precedencia: marca > empleado > proceso > sector > turno base.

## Definiciones que elegí (revisalas)
- Varios filtros = «cumple alguno»; casilla «Cumplir todas a la vez» = «cumple todos».
- «Incompletas» = sin salida **o** sin entrada. «Fuera de jornada» = fichadas en un día sin jornada (no marcado como extra).
- Fichada manual por defecto = horario del turno de ese día; si no tiene turno ese día hay que indicar horas. Se omite a quien ya tiene fichadas dentro de ese horario.
- No se pueden cargar fichadas futuras.

## Verificación
Probado solo en PostgreSQL local (pruebas 0011: 82/82; regresión completa OK). **No** se ejecutó en tu Supabase: probalo ahí tras aplicarla.
