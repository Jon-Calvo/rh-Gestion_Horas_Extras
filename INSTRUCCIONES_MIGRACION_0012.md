# Migración 0012 — Decisiones de jornada por rangos

**Aplicar después de la 0011.** Archivo: `0012_jornadas_decisiones.sql` (idempotente, no borra datos). Pegarlo completo en el SQL Editor de Supabase y ejecutar. Luego desplegar el código web (`horas-extras-web.zip`).

## Qué agrega
- Tabla `jornada_decisiones` (auditada): por empleado y día, uno o más **rangos** de tipo JORNADA, EXTRA, SOBREPASA, CAMBIO_TURNO o NO_COMPUTA (el cambio de turno puede ir a un turno existente o a un horario libre).
- Nuevas RPC (permiso «Gestionar Jornadas», dentro del alcance del usuario): `rpc_jornada_decision_previa` (calcula la sugerencia sin guardar), `rpc_jornada_decision_aplicar` (guarda para uno o varios empleados), `rpc_jornada_decision_guardar` (rangos a mano) y `rpc_jornada_decision_quitar`.
- `rpc_jornadas_dias`, `rpc_jornadas_dia`, `rpc_jornadas_dia_conteos` y `rpc_jornadas_resumen` devuelven lo decidido, los días «pendientes de decisión» y filtros nuevos (PENDIENTE_DECISION, DECIDIDO, CAMBIO_TURNO).
- Pantalla: franja «Decisión» debajo de cada barra de color (las barras se mantienen), panel de decisión con atajos y rangos editables, columna «Decisión» y botón «Decidir jornada (N)» para varios empleados con vista previa.
- Excel: columnas Llegó tarde, Estado de la decisión, horas por tipo, turno destino, detalle y quién decidió; hoja «Decisiones» (una fila por rango); en el período, horas decididas y días pendientes. Área, sector y proceso ya figuraban y se mantienen.

## Definiciones que elegí (revisalas)
- Tolerancia = la de Configuración (`fichadas_tolerancia_minutos`); redondeo = el existente (`fichadas_redondeo_minutos`), **hacia abajo y solo para horas extra**; lo que no llega al múltiplo queda «No se computa». Ambos se pueden cambiar en cada decisión. Los textos de Configuración ahora lo aclaran. 0 = sin redondeo.
- «Sobrepasa» es un tipo propio: se ve como control y no se paga.
- «Pendiente de decisión» = fichadas fuera del turno por más que la tolerancia sin decisión tomada. Nada se reconoce solo: la sugerencia la acepta una persona.
- «Llegó tarde» sigue calculándose como antes, salvo que la decisión sea cambio de turno o no tenga rango de jornada.
- «No cumple» cuenta jornada + extra decididos contra la referencia, menos la tolerancia.
- Solo se puede decidir sobre días sin fichadas incompletas, y los rangos deben caer dentro de lo fichado. En lote se omite a quien ya tiene decisión salvo «Reemplazar».
- Las decisiones **no** afectan Conciliación, solicitudes ni ranking. Las marcas anteriores («adelantó turno», «día extra») siguen existiendo y se pueden quitar desde el panel.
- Sin nuevos tipos de alcance ni columnas de configuración.

## Verificación
Probado solo en PostgreSQL local: pruebas 0012 66/66 y las 13 suites en verde; 0012 se aplicó dos veces sin errores. **No** se ejecutó en tu Supabase. Frontend: tsc, tests y build compilan; las pantallas no se vieron con datos reales.
