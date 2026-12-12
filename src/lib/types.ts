// Tipos escritos a mano según 0001_schema_inicial_consolidado_v2_1_SUPABASE.sql.
export type Nivel = "TODO" | "AREA" | "SECTOR" | "PROCESO" | "NADA";
export type Situacion = "BORRADOR" | "EN_APROBACION" | "APROBADA" | "RECHAZADA" | "FINALIZADA" | "CANCELADA" | "ELIMINADA";
export type EstadoAprobacion = "PENDIENTE_APROBACION" | "APROBADO" | "RECHAZADO";
export type EstadoAsistencia = "NO_APLICA" | "PENDIENTE_INGRESO" | "INGRESO_REGISTRADO" | "YA_ESTABA_EN_PLANTA" | "NO_PRESENTADO";
export type EstadoRegistro = "ACTIVO" | "REEMPLAZADO" | "CANCELADO";
export type TemaApp = "CLARO" | "OSCURO" | "SISTEMA";

export interface Area { id: string; nombre: string; activo: boolean }
export interface Sector { id: string; area_id: string; nombre: string; activo: boolean }
export interface Proceso { id: string; sector_id: string; nombre: string; activo: boolean }
export interface Motivo { id: string; motivo: string; tipo: "PRODUCTIVO" | "IMPRODUCTIVO"; requiere_aprobacion: boolean; activo: boolean }
export interface CategoriaTipo { id: string; codigo: string; descripcion: string | null; activo: boolean }
export interface Categoria { id: string; categoria_tipo_id: string; valor_hora: number; moneda: string; vigente_desde: string; vigente_hasta: string | null }
export interface BandaHoraria { id: string; descripcion: string; hora_desde: string; hora_hasta: string; multiplicador: number; multiplicador_feriado: number | null; activo: boolean; dia_desde?: number; dia_hasta?: number; concepto_id?: string | null }
export interface ConceptoHorario { id: string; numero: number; descripcion: string; multiplicador: number; multiplicador_feriado: number | null; activo: boolean }
export interface Feriado { id: string; fecha: string; descripcion: string | null }
export interface IbConfig { id: string; descripcion: string; activo: boolean }
export interface BandaRanking {
  id: string; descripcion: string; ranking_inferior: number; ranking_superior: number | null; color: string;
  aplica_a_solicitud: boolean; aplica_a_real: boolean; bloqueo_seleccion: "PERMITIDO" | "ADVERTENCIA" | "BLOQUEADO"; activo: boolean;
}

export interface ConfigGeneral {
  id: number; dias_maximos_antiguedad: number; emails_activos: boolean; ranking_periodo: "MENSUAL" | "TRIMESTRAL" | "ANUAL";
  control_ingreso_permite_eliminar: boolean; nivel_auditoria_negocio: "DESACTIVADA" | "BASICA" | "COMPLETA";
  retencion_auditoria_meses: number | null; zona_horaria: string; ultimo_reseteo_ranking: string | null;
  // Migración 0005 (opcionales: no vienen si todavía no se aplicó).
  horas_maximas_solicitud?: number | null; minutos_intervalo?: number; fichadas_redondeo_minutos?: number; fichadas_tolerancia_minutos?: number;
  // Migración 0006.
  sesion_horas_maximas?: number | null; sesion_cerrar_al_cerrar_navegador?: boolean;
  // Migración 0008.
  empleados_fuera_alcance?: boolean;
  // Migración 0013.
  jornada_par_max_horas?: number; fichadas_repetida_minutos?: number; jornada_dia_max_horas?: number;
}
export interface ConfigApariencia {
  id: number; nombre_empresa: string | null; logo_url: string | null; logo_url_secundario?: string | null; subtitulo_app?: string | null; nombre_empresa_secundario?: string | null; color_primario: string; color_primario_hover: string;
  color_secundario: string; color_acento: string; color_exito: string; color_advertencia: string; color_error: string; tema_predeterminado: TemaApp;
}

export interface SolicitudResumen {
  id: string; numero: string | null; situacion: Situacion; solicitante_id: string; solicitante_nombre: string;
  area_id: string; area_nombre: string; sector_id: string; sector_nombre: string; proceso_id: string; proceso_nombre: string;
  motivo_id: string; motivo_nombre: string; motivo_tipo: string; fecha_hora_inicio: string; fecha_hora_fin: string;
  observacion: string | null; moneda: string | null; fecha_hora_solicitud: string; cantidad_empleados: number; total_horas_solicitud: number;
  total_importe_solicitud: number | null; importe_aprobado: number | null; importe_rechazado: number | null; importe_pendiente: number | null;
  // Desglose (migración 0002). Opcionales: si la migración todavía no se aplicó, no vienen.
  empleados_aprobados?: number; empleados_rechazados?: number; empleados_pendientes?: number;
  horas_aprobadas?: number; horas_rechazadas?: number; horas_pendientes?: number;
  empleados_conciliados?: number;
}
export interface EmpleadoDetalle {
  solicitud_empleado_id: string; solicitud_id: string; empleado_id: string; legajo: string; nombre_completo: string;
  ib_descripcion: string | null; ranking_horas_al_momento: number | null; estado_aprobacion: EstadoAprobacion;
  estado_asistencia: EstadoAsistencia; estado_registro: EstadoRegistro; motivo_rechazo: string | null; total_horas: number;
  total_importe: number | null; fecha_hora_aprobacion: string | null; usuario_aprobacion_id: string | null;
  fecha_hora_ingreso: string | null; usuario_control_ingreso_id: string | null; reemplaza_a: string | null;
  reemplaza_a_legajo: string | null; reemplaza_a_nombre: string | null; observacion_control_ingreso?: string | null;
  // Migración 0005.
  tipo_pago?: "JORNAL" | "MENSUAL" | null; real_inicio?: string | null; real_fin?: string | null; horas_reales?: number | null;
  importe_real?: number | null; real_origen?: "FICHADA" | "MANUAL" | null; observacion_real?: string | null; fecha_hora_real?: string | null;
}
export interface EmpleadoResumen {
  id: string; legajo: string; nombre_completo: string; categoria_codigo: string; area_id: string | null; area_nombre: string | null;
  sector_id: string | null; sector_nombre: string | null; proceso_id: string | null; proceso_nombre: string | null;
  estado: "ACTIVO" | "INACTIVO"; ranking_horas: number; ranking_horas_real: number | null; ib_id: string | null; ib_descripcion: string | null;
  fecha_alta: string; fecha_baja: string | null; tipo_pago?: "JORNAL" | "MENSUAL" | null;
}
export interface DetalleCalculo {
  id: string; solicitud_empleado_id: string; fecha: string; banda_horaria_id: string; horas: number; valor_hora: number;
  moneda: string; multiplicador: number; importe: number; es_feriado: boolean;
}
export interface PermisosScope { puede_ver: boolean; puede_modificar: boolean; puede_aprobar: boolean; puede_reabrir: boolean; puede_control_ingreso: boolean }
export interface AuditoriaNegocio {
  id: string; fecha_hora: string; usuario_id: string | null; origen: string; nivel: string; modulo: string; entidad_tipo: string;
  entidad_id: string | null; evento: string; estado_anterior: string | null; estado_nuevo: string | null; datos: Record<string, unknown> | null;
}
export interface UsuarioPermisos {
  usuario_id: string; visibilidad_nivel: Nivel; aprobacion_nivel: Nivel; modificacion_nivel: Nivel; reapertura_nivel: Nivel;
  control_ingreso: boolean; puede_ver_importes: boolean; puede_eliminar_cancelar: boolean; puede_importar: boolean; jornadas_ver?: boolean; jornadas_marcar?: boolean;
  puede_exportar: boolean; puede_quitar_control_ingreso: boolean;
}

export const SITUACION_LABEL: Record<Situacion, string> = {
  BORRADOR: "Borrador", EN_APROBACION: "En aprobación", APROBADA: "Aprobada", RECHAZADA: "Rechazada",
  FINALIZADA: "Finalizada", CANCELADA: "Cancelada", ELIMINADA: "Eliminada",
};
export const APROBACION_LABEL: Record<EstadoAprobacion, string> = { PENDIENTE_APROBACION: "Pendiente", APROBADO: "Aprobado", RECHAZADO: "Rechazado" };
export const ASISTENCIA_LABEL: Record<EstadoAsistencia, string> = {
  NO_APLICA: "—", PENDIENTE_INGRESO: "Pendiente de ingreso", INGRESO_REGISTRADO: "Ingresó", YA_ESTABA_EN_PLANTA: "Ya estaba en planta", NO_PRESENTADO: "No se presentó",
};
export const NIVEL_LABEL: Record<Nivel, string> = { TODO: "Todo", AREA: "Área", SECTOR: "Sector", PROCESO: "Proceso", NADA: "Ninguno" };
export const ROL_LABEL: Record<string, string> = {
  DESARROLLADOR: "Desarrollador", ADMIN: "Administrador", RRHH: "RRHH", RESPONSABLE: "Responsable",
  APROBADOR: "Aprobador", CONTROL_INGRESO: "Control de ingreso", CONSULTA: "Consulta",
};
export const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"] as const;
export const DIAS_CORTO = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"] as const;

// ---- Jornadas (migración 0009) ----
export interface TurnoDia { turno_id: string; dia: number; hora_inicio: string | null; hora_fin: string | null }
export interface Turno { id: string; numero: number; codigo: string; nombre: string; activo: boolean }
export interface JornadaResumen {
  empleado_id: string; legajo: string; nombre_completo: string; area_nombre: string | null; sector_nombre: string | null; proceso_nombre: string | null;
  horas_jornada: number | null; turno_actual: string | null; total_filas: number;
  dias_planificados: number; dias_sin_fichadas: number; dias_con_fichadas: number; planificado_min: number;
  min_en_turno: number; min_extendido: number; min_sin_jornada: number; min_extra_marcado: number;
  min_tarde: number; dias_tarde: number; dias_sin_jornada: number; incompletas: number; tipo_pago: "JORNAL" | "MENSUAL" | null;
  min_jornada_dec: number; min_extra_dec: number; min_sobrepasa_dec: number; min_cambio_dec: number; min_nocomputa_dec: number; dias_decididos: number; dias_pendientes: number;
  dias_anomalia?: number; dias_manuales?: number;
}
export interface JornadaDiaFila {
  empleado_id: string; legajo: string; nombre_completo: string; area_nombre: string | null; sector_nombre: string | null; proceso_nombre: string | null;
  tipo_pago: "JORNAL" | "MENSUAL" | null; turno_codigo: string | null; inicio: string | null; fin: string | null; planificado_min: number | null;
  referencia_min: number | null; trabajado_min: number; min_extendido: number; min_tarde: number; primera_entrada: string | null; ultima_salida: string | null;
  incompletas: number; marca: "TURNO_ADELANTADO" | "EXTRA" | null; ausente: boolean; tarde: boolean; sobrepasa: boolean; no_cumple: boolean; sin_salida: boolean; sin_entrada: boolean; fuera_jornada: boolean; manual: boolean; etiquetas: string[]; total_filas: number;
  dec_jornada: number; dec_extra: number; dec_sobrepasa: number; dec_cambio: number; dec_nocomputa: number; decidido: boolean; pendiente: boolean; cambio_turno: boolean; decision: DecisionTramo[] | null;
  // Migración 0013.
  fichada_origen?: FichadaOrigen; estado_decision?: EstadoDecision | null; repetida?: boolean; par_largo?: boolean; par_corto?: boolean; jornada_excesiva?: boolean; anomalia?: boolean; ajustadas?: number; ajustes_txt?: string | null;
}
export type FichadaOrigen = "RELOJ" | "MANUAL";
export type EstadoDecision = "PENDIENTE" | "DECIDIDO" | "NO_REQUIERE";
export interface JornadaDiaConteos {
  con_actividad: number; ausentes: number; tarde: number; sobrepasan: number; no_cumplen: number; sin_salida: number; sin_entrada: number;
  incompletas: number; fuera_jornada: number; extra: number; adelanto: number; manual: number; cambio_turno: number; decidido: number; pendiente_decision: number;
  reloj?: number; no_requiere?: number; anomalias?: number; repetidas?: number; par_largo?: number; par_corto?: number; jornada_excesiva?: number;
}
export type TipoDecision = "JORNADA" | "EXTRA" | "SOBREPASA" | "CAMBIO_TURNO" | "NO_COMPUTA";
export interface DecisionTramo {
  id?: string; tipo: TipoDecision; desde: string; hasta: string; minutos?: number; turno_id: string | null; turno_codigo?: string | null; observacion?: string | null; usuario?: string | null; creado?: string;
}
export interface JornadaPar { e: string; s: string | null; em?: boolean; sm?: boolean }
export interface JornadaDia {
  empleado_id: string; fecha: string; turno_id: string | null; turno_codigo: string | null; origen: "EXCEPCION_EMPLEADO" | "EXCEPCION_PROCESO" | "EXCEPCION_SECTOR" | "ASIGNACION" | "NINGUNO";
  inicio: string | null; fin: string | null; planificado_min: number | null; marca: "TURNO_ADELANTADO" | "EXTRA" | null; observacion: string | null;
  pares: JornadaPar[]; incompletas: number; min_en_turno: number; min_extendido: number; min_sin_jornada: number; min_extra_marcado: number; min_tarde: number; sin_entrada?: number; manuales?: number;
  dec_n: number; dec_jornada: number; dec_extra: number; dec_sobrepasa: number; dec_cambio: number; dec_nocomputa: number; dec_pendiente: number; decision: DecisionTramo[] | null; pendiente: boolean;
  repetidas?: number; pares_largos?: number; pares_cortos?: number; jornada_excesiva?: boolean; ajustadas?: number; ajustes_txt?: string | null;
}
export type SituacionFichada = "OK" | "SIN_SALIDA" | "SIN_ENTRADA" | "REPETIDA" | "PAR_LARGO" | "PAR_CORTO" | "DESCARTADA";
export type MotivoAjuste = "TARJETA_OTRA_PERSONA" | "REPETIDA" | "ERROR_DE_FICHADA" | "OLVIDO_DE_FICHAR" | "OTRO";
export interface FichadaDia {
  origen: FichadaOrigen; fecha_hora: string; fecha_hora_original: string; tipo: "ENTRADA" | "SALIDA"; tipo_original: "ENTRADA" | "SALIDA"; manual_id: string | null;
  ajuste: "DESCARTADA" | "CORREGIDA" | null; motivo: MotivoAjuste | null; observacion: string | null; usuario: string | null; creado: string | null; estado: SituacionFichada; par_con: string | null;
}
export type AccionCorreccion = "COMPLETAR_SALIDA" | "COMPLETAR_ENTRADA" | "DESCARTAR_REPETIDAS";
export interface CorreccionPrevia { empleado_id: string; legajo: string; nombre_completo: string; aplicable: boolean; motivo: string | null; anomalia: string | null; detalle: string | null }
export interface ImportacionFichadas {
  id: string; archivo: string; periodo_desde: string; periodo_hasta: string; eventos_total: number; eventos_nuevos: number; eventos_actuales: number;
  usuario_nombre: string | null; created_at: string; conciliaciones_periodo: number;
}
