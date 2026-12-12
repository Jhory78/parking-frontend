import { PaymentMethod } from './billing.model';
import { VehicleType } from './parking.model';

/** Contrato en Parking/docs/API-TURNOS.md (RF-53). Montos en pesos; horas ISO-8601 UTC. */
export interface ShiftSummary {
  operatorId: number;
  operatorName: string;
  /** Cierre anterior o primer movimiento; null si no hay movimientos. */
  startedAt: string | null;
  endedAt: string;
  /** Ingresos registrados que no se cancelaron. */
  entries: number;
  exits: number;
  cancelledEntries: number;
  entriesByVehicleType: { vehicleType: VehicleType; entries: number }[];
  paymentCount: number;
  totalAmount: number;
  byPaymentMethod: { method: PaymentMethod; amount: number; payments: number }[];
  voidedPayments: number;
  voidedAmount: number;
  /** Pagos válidos en efectivo: lo que se debe entregar. */
  expectedCash: number;
  /** Del más antiguo al más reciente. */
  movements: ShiftMovement[];
  payments: ShiftPayment[];
}

export interface ShiftMovement {
  at: string;
  type: 'ENTRY' | 'EXIT';
  entryId: number;
  plate: string;
  vehicleType: VehicleType;
  space: string;
  /** Ingreso registrado por error y cancelado. */
  cancelled: boolean;
  /** Solo en salidas. */
  amountCharged: number | null;
}

export interface ShiftPayment {
  paymentId: number;
  paidAt: string;
  plate: string;
  method: PaymentMethod;
  amount: number;
  voided: boolean;
}

/** POST /shifts/current/close. Los dos campos son opcionales. */
export interface CloseShiftRequest {
  cashCounted?: number | null;
  notes?: string | null;
}

export const SHIFT_NOTES_MAX_LENGTH = 500;

/** Los totales quedaron fijos al cerrar. */
export interface ShiftClosureResponse {
  id: number;
  operator: { id: number; name: string };
  startedAt: string;
  closedAt: string;
  entries: number;
  exits: number;
  cancelledEntries: number;
  payments: number;
  totalAmount: number;
  cashAmount: number;
  cardAmount: number;
  transferAmount: number;
  voidedPayments: number;
  voidedAmount: number;
  cashCounted: number | null;
  /** cashCounted - cashAmount: negativo si falta dinero. */
  cashDifference: number | null;
  notes: string | null;
  /** null en las listas. */
  detail: ShiftSummary | null;
}

export interface ShiftClosurePage {
  content: ShiftClosureResponse[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}
