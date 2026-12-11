import { ChargeSummary, EntryPayment, PaymentStatus } from './billing.model';
import { VehicleType } from './parking.model';

/** CANCELLED: registrado por error (p. ej. placa mal leída); sin cobro y con la plaza liberada. */
export type EntryStatus = 'ACTIVE' | 'CLOSED' | 'CANCELLED';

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

/** POST /entries/exit */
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
  /** Cobro calculado en la salida; null mientras está dentro, si se canceló y en ingresos cerrados antes del Sprint 4. */
  charge: ChargeSummary | null;
  /** Siempre NO_CHARGE en ingresos activos y PENDING justo después de la salida. */
  paymentStatus: PaymentStatus;
  /** Solo cuando paymentStatus es PAID. Un pago anulado no aparece: el ingreso vuelve a PENDING. */
  payment: EntryPayment | null;
}

/** Filtros de GET /entries (RF-10). */
export interface EntryHistoryFilters {
  /** Parte de la placa, en cualquier formato. */
  plate?: string;
  /** ISO-8601 UTC, inclusive. */
  from?: string;
  /** ISO-8601 UTC, exclusive. */
  to?: string;
  /** Empieza en 0. */
  page: number;
  size: number;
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
