# Horas Extras — Interfaz web (Next.js + Supabase + Vercel)

Interfaz para el esquema **Horas Extras V2.1**. Toda la lógica de negocio vive en la base (22 funciones `rpc_*`, RLS, triggers); la interfaz solo las invoca y muestra los mensajes de error de la base. Los botones que se ven según permisos son una ayuda visual: la autoridad es siempre la base.

## Pantallas
Ingreso · Panel · Solicitudes (lista, nueva, detalle con aprobación por empleado, control de ingreso, reemplazos, rectificación, cronología) · Aprobaciones · Control de ingreso · Empleados (+ importación xlsx/CSV) · Ranking · Estadísticas · Usuarios y permisos · Catálogos · Configuración y apariencia · Auditoría. Modo claro / oscuro / según dispositivo; adaptado a PC, tablet y celular.

## Orden de actualización (cambios de noviembre)
1. Aplicá primero la migración `0002_bandas_por_dia_y_observacion_ingreso.sql` en Supabase (ver `INSTRUCCIONES_MIGRACION_0002.md`).
2. Después publicá esta versión de la interfaz. Sin la migración, las bandas no aceptan días, el control de ingreso no guarda observación y no aparece el desglose de aprobados/rechazados.

## Novedades (tercera tanda)
- **Mensajes sobre formularios abiertos**: los avisos usan la capa superior del navegador (popover), así se ven nítidos sobre cualquier ventana. Mientras hay un formulario abierto no se pueden clickear, pero se cierran solos.
- **Importes**: en el detalle y en la lista se ve total y aprobado; un botón muestra rechazado y pendiente.
- **Estadísticas** (`/estadisticas`): mes en curso por defecto, selector de mes. KPIs, comparativo contra el mes anterior (valor y %), tendencia de 6 meses, Top 5 procesos / motivos / sectores por horas e importe aprobado, Top 5 empleados, mix productivo/improductivo. Los KPIs de importe solo los ven quienes tienen permiso de importes. Se cuentan solicitudes en aprobación, aprobadas, rechazadas y finalizadas; el mes se toma por fecha de inicio; las horas aprobadas son las programadas (no se descuenta «no se presentó»). Los importes no se suman entre monedas: se muestra la principal y un aviso de las otras. No requiere migración.
- **Feriados**: botón «Importar Excel / CSV» (columnas Fecha, Descripción; con vista previa; actualiza si la fecha ya existe).
- **Usuarios**: se ve y se edita el e-mail (requiere `SUPABASE_SERVICE_ROLE_KEY`). Un admin que no es DESARROLLADOR no puede modificar e-mail ni clave de un DESARROLLADOR.
- Pruebas de lógica: `npx tsx --tsconfig tsconfig.json tests/kpis.test.ts` y `tests/tabular.test.ts`.

## Novedades (cuarta tanda)
- **Segundo logo y segundo nombre** (Configuración → Apariencia): el encabezado del menú conserva logo 1, nombre 1 y el texto gris; el logo 2 y el nombre 2 van al pie del menú y en la pantalla de ingreso. El **texto gris** (antes fijo «Horas extras») es editable. Requieren las migraciones `0003` (logo 2 y nombre 2) y `0004` (texto gris); sin ellas la pantalla funciona igual y avisa que falta.
- **Contadores en el menú**: «Aprobaciones» (solicitudes en aprobación dentro de tu alcance) y «Control de ingreso» (aprobadas pendientes de control) muestran un número rojo. Se actualizan al navegar, al volver a la pestaña y cada 60 s (`/api/pendientes`).

## Novedades (décima tanda) — requiere la migración 0010

- **Jornadas → «Por día»**: elegís una fecha (por defecto ayer) y ves listas con cantidades: **Ausentes**, **Sobrepasan la jornada**, **No cumplen la jornada** e **Ingresaron tarde**. Desde cada fila se abre el detalle y, con permiso, se puede marcar «adelantó el turno» o «extra».
- **Filtro Jornal / Mensual** en las dos vistas (por día y por período).
- **Exportar a Excel** (quien tiene el permiso de exportar): baja todas las filas del filtro actual, no solo la página en pantalla, con una hoja «Criterios» que explica los filtros y las reglas. Horas en decimal para poder sumar y filtrar.
- Reglas del día (también en la pantalla): ausente = tiene turno ese día y no fichó; referencia = el menor entre el horario del turno y las horas de jornada del empleado (sin turno, sus horas de jornada); sobrepasa / no cumple se miden con la tolerancia de fichadas; los feriados no se consideran.

## Novedades (novena tanda) — requiere la migración 0009

- **Módulo Jornadas** (menú «Personal»): panel por empleado con filtros de semana / mes / año y área / sector / proceso / texto. Muestra horas fichadas frente al turno: dentro del turno, fuera del turno, llegada tarde, sin jornada definida y extras marcados. El cálculo diario está en la base (`fn_jornada_dias`); la pantalla solo dibuja.
- **Turnos**: catálogo de semanas tipo con inicio y fin por día (distintos horarios por día, días libres, turnos que cruzan la medianoche). Solo administradores los editan.
- **Asignación**: turno base a empleados, a un sector o a un proceso desde una fecha; excepciones por fechas (adelantos de turno del sector, rotaciones puntuales); horas de jornada en lote.
- **Marcas del conciliador**: «Adelantó el turno» (con horario real) y «Es extra» para un día. Solo cambian el panel; no tocan solicitudes ni ranking.
- **Importaciones de fichadas**: listado de archivos cargados y borrado de uno subido por error (pide escribir el nombre del archivo).
- **Excel de Empleados**: columnas nuevas `horas_jornada` y `turno` (código del catálogo).
- **Permisos nuevos** en Usuarios: «Ver Jornadas» y «Gestionar Jornadas». Respetan el alcance de visibilidad existente (no hay un tipo de alcance nuevo).

## Novedades (octava tanda) — requiere la migración 0008

- **Empleados fuera de alcance**: nuevo interruptor en Configuración («Permitir agregar empleados de cualquier área, sector o proceso»). Apagado por defecto. La base también lo controla, no solo la pantalla.
- **Buscador de empleados** al agregar: un solo campo que filtra por legajo, nombre, área, sector y proceso (varias palabras se combinan). Trae hasta 50 resultados desde el servidor.
- **Ranking**: columnas Sector y Proceso junto a Área.

## Novedades (séptima tanda) — requiere la migración 0007

- **N° identificador entero e inmutable** en Áreas, Sectores, Procesos, Motivos, Tipos de categoría, Configuración IB, Usuarios y Criterios horarios. Se asigna por orden de creación, no cambia al renombrar y no se reutiliza. Se ve en la columna «N°» de Catálogos.
- **Excel de solicitudes**: nuevas columnas IdSolicitante, IdMotivo, IdArea, IdSector, IdProceso, IdCategoria, IdIB, IdUsuarioAprobacion e IdUsuarioControlIngreso. Las columnas de horas ahora son una por **criterio horario** y llevan su N° en el encabezado (`Hs [1] Extras (al 50%)`).
- **Criterios horarios** (nuevo catálogo): el criterio define nombre y factores (normal y feriado); las **franjas horarias** eligen un criterio y solo llevan días y horas. Cambiar el factor o el nombre del criterio actualiza todas sus franjas.
- **Estadísticas**: filtros Área → Sector → Proceso (en cascada) y Solicitante (selección única, por los datos de la solicitud) y vista **Año completo** (12 meses contra el año anterior). Todo viaja en la URL y se refleja en el PDF.

## Novedades (sexta tanda)

Requiere la migración `0006_alcances_multiples_y_sesion.sql` (aplicarla **antes** de publicar esta versión).

- **Duración de la sesión** (Administración → Configuración): horas máximas desde el ingreso y «cerrar la sesión al cerrar el navegador». La web guarda la cookie `he_sesion` al iniciar sesión y el proxy la revisa en cada pedido. Se aplica a los próximos ingresos; quienes ya estaban conectados deberán ingresar una vez más. Para un corte estricto del lado del servidor, Supabase ofrece además «Time-box user sessions» (plan Pro).
- **Catálogos**: orden al hacer clic en el encabezado (↑ ↓) y buscador. **Usuarios**: orden por encabezado.
- **Estadísticas**: botón «Exportar PDF» (abre la impresión del navegador: destino «Guardar como PDF»; hoja A4 apaisada, tema claro, sin menú).
- **Permisos con varios elementos**: cada permiso (ver, aprobar, modificar, reabrir) admite varias áreas, varios sectores o varios procesos, según su nivel. Se guarda con `rpc_guardar_alcance_usuario` (reemplazo atómico).
- **Excel de solicitudes**: columnas `FeriadosEnExtra`, `HsFeriado` y `FactoresAplicados` (un renglón por día, banda y factor usado).
- Pruebas: `npx tsx --tsconfig tsconfig.json tests/sesion.test.ts`, `tests/feriados-csv.test.ts`.

## Novedades (quinta tanda)

Requiere la migración `0005_limites_tipo_empleado_y_fichadas.sql` (aplicarla **antes** de publicar esta versión).

- **Límite de horas por solicitud** y **intervalo de minutos** (Administración → Configuración). El límite se valida también en la base.
- **Tipo de empleado Jornal / Mensual**: alta/edición, importación Excel (columna opcional `tipo`) y exportación CSV de solicitudes (`TipoEmpleado`).
- **Conciliación de fichadas** (menú Operación → Conciliación): importa el Excel del reloj (.xls/.xlsx, librería `@e965/xlsx`), propone el tiempo real por superposición con el horario solicitado y una persona lo confirma o indica otro horario (con observación). No modifica el horario de la solicitud; el ranking se corrige por la diferencia. La CSV suma HorasReales, InicioReal, FinReal, OrigenTiempoReal, ObservacionTiempoReal e ImporteReal (este último solo con permiso de importes).
- **Estadísticas**: filtro por tipo de empleado (Jornal / Mensual) y tabla comparativa Jornal vs Mensual (empleados, horas, % de horas, horas por empleado, importe y costo por hora si tenés permiso).
- Pruebas del lector de fichadas: `npx tsx --tsconfig tsconfig.json tests/fichadas.test.ts`.

## Decimales
En los campos decimales podés escribir **coma o punto** (`1,5` o `1.5`); se guardan igual. No uses separador de miles. En el CSV los números salen con coma decimal.

## Variables de entorno
| Variable | Dónde | Uso |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel (todas) | Project URL de Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel (todas) | Clave anon/publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel, **solo servidor** (sin prefijo NEXT_PUBLIC) | Crear usuarios y cambiar contraseñas desde «Usuarios». Opcional: sin ella el resto funciona y esa función avisa que falta configurarla. |

## Puesta en marcha local
```bash
cp .env.example .env.local   # completar valores
npm install
npm run dev
```

## Deploy en Vercel
1. Subí esta carpeta a un repositorio de GitHub (el `.gitignore` ya excluye `node_modules`, `.next` y `.env*`).
2. Vercel → *Add New Project* → importá el repo (Framework: Next.js, detectado solo).
3. En *Environment Variables* cargá las tres variables de arriba y desplegá.
4. Supabase → *Authentication → URL Configuration*: poné la URL de Vercel como *Site URL*.
5. Ingresá con el usuario DESARROLLADOR que creaste. Desde «Usuarios y permisos» das de alta al resto.

## Qué se verificó y qué no
- Verificado: `tsc` sin errores y `next build` exitoso; capturas de Estadísticas (claro PC / oscuro celular, datos simulados), lógica de KPIs y lectura de Excel/CSV con pruebas propias; capturas de ingreso, control de ingreso (filtros y ventana de registro), aprobaciones (IB y color) y edición de bandas, renderizadas con datos simulados; el armado del CSV probado con datos simulados.
- Módulo Jornadas: la lógica de base se probó en PostgreSQL 16 local (74 pruebas) y la geometría de las barras con pruebas unitarias; las pantallas nuevas compilan pero **no se renderizaron con datos**.
- Filtros por día y Excel: la lógica de base se probó en PostgreSQL 16 local (38 pruebas) y el .xlsx se generó y volvió a leer en pruebas; las pantallas compilan pero **no se renderizaron con datos** ni se probó la descarga en un navegador.
- **No verificado**: funcionamiento contra tu Supabase real (login, RPC, RLS, importación, alta de usuarios), ni el resto de las pantallas renderizadas con datos. Hacé una pasada con usuarios de prueba (admin, aprobador, control de ingreso, sin permisos, inactivo) antes de usarlo en producción.
- Los tipos de `src/lib/types.ts` están escritos a mano según el esquema; si cambia el esquema, actualizarlos.

## Undécima tanda
- Exportar catálogos (admin, Excel con una hoja por catálogo) y planilla de empleados (mismas columnas que la plantilla de importación; requiere permiso de exportar).
- Solicitudes nuevas: «Motivos» muestra solo el motivo.
- Jornadas: filtros múltiples en la lista del día; fichada manual («Se presentó», «Marcar presentes», completar entrada/salida, quitar); excepciones por fecha con multiselección (empleados, sectores, procesos); «Asignar turno base» también filtra por proceso.
- Estadísticas: filtros de área, sector, proceso y solicitante con selección múltiple (se aplican al cerrar el desplegable).
- Requiere la migración 0011 (ver `INSTRUCCIONES_MIGRACION_0011.md`).

## Duodécima tanda — requiere la migración 0012
Decisiones de jornada por rangos (jornada / extra / sobrepasa / cambio de turno / no computa), decisión masiva con vista previa, franja «Decisión» sobre las barras, filtros nuevos y columnas/hoja nuevas en el Excel. Ver `INSTRUCCIONES_MIGRACION_0012.md`.

## Decimotercera tanda — requiere la migración 0013
- Panel «Fichadas del día» en el detalle: ver, agregar, corregir, descartar (con motivo) y restaurar fichadas; el reloj nunca se modifica.
- «Corregir fichadas (N)» para varios empleados con vista previa: completar salida/entrada, descartar repetidas.
- Lista, detalle y filtros separados en **Fichada** (Reloj/Manual), **Estado de la decisión** (Pendiente/Decidido/No requiere) y **Estado de jornada**.
- Excel del día con lo fichado y lo decidido por separado, con fechas de entrada y salida.
- Configuración: máximo de horas por par, minutos de repetida y horas máximas por día.
- Ver `INSTRUCCIONES_MIGRACION_0013.md`.
