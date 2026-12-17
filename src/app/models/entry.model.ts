import { AmountDue, EntryPayment, ChargeSummary, PaymentStatus } from './billing.model';
import { VehicleType } from './parking.model';

/** CANCELLED: registrado por error (p. ej. placa mal leída); sin cobro y con la plaza liberada. */
export type EntryStatus = 'ACTIVE' | 'CLOSED' | 'CANCELLED';

/** Para el filtro del historial (RF-46). */
export const ENTRY_STATUS_LABELS: Record<EntryStatus, string> = {
  ACTIVE: 'Dentro',
  CLOSED: 'Salió',
  CANCELLED: 'Cancelado'
};

/**
 * RF-47 y RF-56: INSIDE parqueado y debe pagar antes de salir; READY_TO_LEAVE ya pagó y puede salir hasta
 * `exitDeadline`; AWAITING_PAYMENT salió sin pagar antes de RF-56 y aún ocupa la plaza; LEFT ya se fue.
 */
export type VehicleState = 'INSIDE' | 'READY_TO_LEAVE' | 'AWAITING_PAYMENT' | 'LEFT';

export const VEHICLE_STATE_LABELS: Record<VehicleState, string> = {
  INSIDE: 'Dentro del parqueadero',
  READY_TO_LEAVE: 'Pagó, puede salir',
  AWAITING_PAYMENT: 'Salió, pendiente de pago',
  LEFT: 'Ya salió'
};

/** Etiquetas en singular, para un vehículo concreto. */
export const VEHICLE_TYPE_SINGULAR_LABELS: Record<VehicleType, string> = {
  CAR: 'Carro',
  MOTORCYCLE: 'Moto'
};

/** POST /entries/recognize (RF-01, RF-02, RF-04, RF-11). No registra nada. */
export interface PlateRecognitionResponse {
  /** Normalizada y con los errores típicos del OCR corregidos. */
  plate: string;
  /** De 0 a 1. */
  confidence: number;
  /** Por debajo del umbral del backend: pedir al operario que la revise. */
  lowConfidence: boolean;
  /** Inferido del formato; null si no es una placa colombiana. */
  vehicleType: VehicleType | null;
  validFormat: boolean;
  /** La placa ya tiene un ingreso activo: registrarla daría 409. */
  alreadyInside: boolean;
}

/** POST /entries. `vehicleType` es opcional si el formato de la placa lo indica (RF-04). */
export interface RegisterEntryRequest {
  plate: string;
  vehicleType?: VehicleType;
}

/** POST /entries/exit (RF-56: 409 si debe algo). Con cámara: POST /entries/exit/camera, multipart "image". */
export interface RegisterExitRequest {
  plate: string;
}

/** Respuesta de POST /entries, POST /entries/exit, GET /entries/active y GET /entries. */
export interface EntryResponse {
  id: number;
  plate: string;
  vehicleType: VehicleType;
  space: { id: number; code: string };
  /** ISO-8601 UTC */
  entryTime: string;
  exitTime: string | null;
  /** Minutos completos; null mientras el vehículo está dentro. */
  durationMinutes: number | null;
  status: EntryStatus;
  /** null en los ingresos anteriores a que se guardara el operario. */
  registeredBy: { id: number; name: string } | null;
  /**
   * RF-56: cobro de la estadía, fijado al pagarla. null mientras no ha pagado, si se canceló y en ingresos
   * cerrados antes del Sprint 4. No incluye el tiempo adicional.
   */
  charge: ChargeSummary | null;
  /** NO_CHARGE mientras no ha pagado la estadía; PENDING solo si salió sin pagar (antes de RF-56) o se anuló. */
  paymentStatus: PaymentStatus;
  /** El último pago válido (la estadía o un tiempo adicional). Un pago anulado no aparece. */
  payment: EntryPayment | null;
  /** Suma de los pagos válidos: estadía más tiempo adicional. */
  amountPaid: number;
}

/** Filtros de GET /entries (RF-10). */
export interface EntryHistoryFilters {
  /** Parte de la placa, en cualquier formato. */
  plate?: string;
  /** RF-46 */
  vehicleType?: VehicleType;
  /** RF-46 */
  status?: EntryStatus;
  /** ISO-8601 UTC, inclusive. */
  from?: string;
  /** ISO-8601 UTC, exclusive. */
  to?: string;
  /** Empieza en 0. */
  page: number;
  size: number;
}

/** GET /entries/vehicle-status/{plate} (RF-47): según el último ingreso no cancelado. 404 si no hay. */
export interface VehicleStatusResponse {
  plate: string;
  state: VehicleState;
  /** ISO-8601 UTC: cuándo se consultó. */
  checkedAt: string;
  /** Mientras está dentro (INSIDE o READY_TO_LEAVE). */
  minutesInside: number | null;
  /** Lo que debe pagar ahora para poder salir; null si no debe nada. */
  amountDue: AmountDue | null;
  /** Suma de los pagos válidos del ingreso. */
  amountPaid: number;
  /** Solo con READY_TO_LEAVE: hasta cuándo puede salir sin pagar tiempo adicional (ISO-8601 UTC). */
  exitDeadline: string | null;
  /** `entry.space` es la ubicación y `entry.entryTime` la hora de ingreso. */
  entry: EntryResponse;
}

/** GET /entries (RF-10): del ingreso más reciente al más antiguo. */
export interface EntryHistoryResponse {
  content: EntryResponse[];
  /** Empieza en 0. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
