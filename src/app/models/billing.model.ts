import { VehicleType } from './parking.model';

/** Tarifa aplicada a un cobro: se elige por la hora de salida (festivo > nocturna > normal). */
export type RateType = 'STANDARD' | 'NIGHT' | 'HOLIDAY';
export type PaymentMethod = 'CASH' | 'CARD' | 'TRANSFER';
/** NO_CHARGE: sin cobro (dentro o salida anterior a las tarifas). PENDING: falta pagar. PAID: pagado. */
export type PaymentStatus = 'NO_CHARGE' | 'PENDING' | 'PAID';

export const RATE_TYPE_LABELS: Record<RateType, string> = {
  STANDARD: 'Normal',
  NIGHT: 'Nocturna',
  HOLIDAY: 'Festiva'
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Efectivo',
  CARD: 'Tarjeta',
  TRANSFER: 'Transferencia'
};

export const PAYMENT_METHOD_ICONS: Record<PaymentMethod, string> = {
  CASH: 'payments',
  CARD: 'credit_card',
  TRANSFER: 'phone_iphone'
};

/** Valores por hora de un tipo de vehículo, en pesos. */
export interface VehicleRates {
  vehicleType: VehicleType;
  standard: number;
  night: number;
  holiday: number;
}

/** GET /rates (RF-27). Montos en pesos enteros. */
export interface TariffResponse {
  rates: VehicleRates[];
  /** "HH:mm" en hora local; nightEnd es exclusivo y puede ser menor (cruza la medianoche). */
  nightStart: string;
  nightEnd: string;
  minimumCharge: number;
  timeZone: string;
  /** Tarifa que pagaría un vehículo que sale ahora. */
  applicableNow: RateType;
  /** Desde hoy, en orden. `date` es "YYYY-MM-DD". */
  upcomingHolidays: { date: string; name: string }[];
}

/** Resumen del cobro en EntryResponse (RF-28, RF-29). */
export interface ChargeSummary {
  rateType: RateType;
  hourlyRate: number;
  /** Cada hora empezada se cobra completa. */
  billedHours: number;
  /** true si se cobró la tarifa mínima en vez de hourlyRate × billedHours. */
  minimumApplied: boolean;
  /** Total a pagar. */
  amount: number;
}

/** `payment` en EntryResponse. El monto pagado es siempre `charge.amount`. */
export interface EntryPayment {
  id: number;
  method: PaymentMethod;
  /** ISO-8601 UTC */
  paidAt: string;
  registeredBy: { id: number; name: string };
}

/** POST /payments (RF-30). El monto no se envía: es el calculado en la salida. */
export interface RegisterPaymentRequest {
  entryId: number;
  method: PaymentMethod;
}

export interface PaymentResponse {
  id: number;
  entryId: number;
  plate: string;
  amount: number;
  method: PaymentMethod;
  /** ISO-8601 UTC */
  paidAt: string;
  registeredBy: { id: number; name: string };
}
