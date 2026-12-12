import { PaymentMethod, PaymentStatus } from './billing.model';
import { EntryStatus } from './entry.model';
import { VehicleType } from './parking.model';

/** Contrato en Parking/docs/API-REPORTES.md. Fechas `YYYY-MM-DD` en la zona del parqueadero. */
export type ReportKind = 'income' | 'vehicles' | 'occupancy';

/** RF-51 (PDF) y RF-52 (Excel). */
export type ExportFormat = 'pdf' | 'xlsx';

export type DayOfWeek = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export const DAY_OF_WEEK_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Lunes',
  TUESDAY: 'Martes',
  WEDNESDAY: 'Miércoles',
  THURSDAY: 'Jueves',
  FRIDAY: 'Viernes',
  SATURDAY: 'Sábado',
  SUNDAY: 'Domingo'
};

/** El backend rechaza períodos más largos. */
export const MAX_REPORT_DAYS = 366;

export interface ReportHeader {
  from: string;
  to: string;
  timeZone: string;
  /** ISO-8601 UTC */
  generatedAt: string;
}

export interface MoneyTotal {
  amount: number;
  payments: number;
}

export interface VehicleTypeIncome extends MoneyTotal {
  vehicleType: VehicleType;
}

/** GET /reports/income (RF-48). Los pagos anulados no suman: van en `voided`. */
export interface IncomeReport extends ReportHeader {
  total: MoneyTotal;
  byVehicleType: VehicleTypeIncome[];
  byPaymentMethod: (MoneyTotal & { method: PaymentMethod })[];
  days: (MoneyTotal & { date: string; byVehicleType: VehicleTypeIncome[] })[];
  voided: MoneyTotal;
}

/** GET /reports/vehicles (RF-49). Los ingresos cancelados solo se cuentan en `cancelledEntries`. */
export interface VehiclesReport extends ReportHeader {
  totalEntries: number;
  uniqueVehicles: number;
  cancelledEntries: number;
  stillInside: number;
  averageStayMinutes: number | null;
  byVehicleType: {
    vehicleType: VehicleType;
    entries: number;
    uniqueVehicles: number;
    averageStayMinutes: number | null;
    percentage: number;
  }[];
  days: { date: string; entries: number; byVehicleType: { vehicleType: VehicleType; entries: number }[] }[];
  /** En orden de llegada. */
  entries: {
    entryId: number;
    plate: string;
    vehicleType: VehicleType;
    space: string;
    entryTime: string;
    exitTime: string | null;
    durationMinutes: number | null;
    status: EntryStatus;
    amountCharged: number | null;
    paymentStatus: PaymentStatus;
  }[];
}

/** GET /reports/occupancy (RF-50). Ocupación = promedio de vehículos estacionados, en % de `totalSpaces`. */
export interface OccupancyReport extends ReportHeader {
  totalSpaces: number;
  /** Horas 0 a 23. */
  byHour: { hour: number; entries: number; averageVehicles: number; averageOccupancy: number }[];
  /** Lunes a domingo. */
  byWeekday: { dayOfWeek: DayOfWeek; days: number; entries: number; averageEntries: number; averageOccupancy: number }[];
  days: { date: string; entries: number; averageOccupancy: number; peakVehicles: number; peakHour: number | null }[];
  /** Hasta 3, de mayor a menor. */
  peakHours: number[];
  /** Hasta 3, de mayor a menor. */
  busiestDays: string[];
  busiestWeekday: DayOfWeek | null;
}
