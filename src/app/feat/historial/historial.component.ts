import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { EntryService } from '../../services/entry.service';
import {
  ENTRY_STATUS_LABELS,
  EntryHistoryResponse,
  EntryResponse,
  EntryStatus,
  VEHICLE_TYPE_SINGULAR_LABELS
} from '../../models/entry.model';
import { VehicleType } from '../../models/parking.model';
import { ChargeDialogComponent } from '../../component/charge-dialog/charge-dialog.component';
import { ReceiptComponent } from '../../component/receipt/receipt.component';
import { VoidPaymentDialogComponent } from '../../component/void-payment-dialog/void-payment-dialog.component';
import { CurrentUserService } from '../../core/users/current-user.service';
import { PAYMENT_METHOD_LABELS, PaymentResponse, RATE_TYPE_LABELS } from '../../models/billing.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';
import { formatPlate } from '../../utils/plate.utils';
import { formatMinutes, minutesSince } from '../../utils/time.utils';

const PAGE_SIZE = 20;

function dateRangeValidator(group: AbstractControl): ValidationErrors | null {
  const { from, to } = group.value;
  return from && to && from > to ? { dateRange: true } : null;
}

/** `2026-10-14` en la zona horaria del navegador, sumando `days`, como ISO-8601 UTC. */
function startOfLocalDay(date: string, days = 0): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + days).toISOString();
}

/**
 * Historial de ingresos (RF-10) con filtros por placa, tipo, estado y fechas (RF-46), incluidos los vehículos que ya salieron, con el estado de su pago (RF-30).
 * Desde aquí se cobra un pendiente, se ve el comprobante (RF-31) y un administrador anula un pago (RF-32).
 */
@Component({
  selector: 'app-historial',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ChargeDialogComponent, ReceiptComponent, VoidPaymentDialogComponent],
  templateUrl: './historial.component.html',
  styleUrls: ['./historial.component.css']
})
export class HistorialComponent implements OnInit {
  readonly singularLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly vehicleTypes: VehicleType[] = ['CAR', 'MOTORCYCLE'];
  readonly entryStatuses: EntryStatus[] = ['ACTIVE', 'CLOSED', 'CANCELLED'];
  readonly entryStatusLabels = ENTRY_STATUS_LABELS;
  readonly formatPlate = formatPlate;
  readonly formatCop = formatCop;
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly paymentMethodLabels = PAYMENT_METHOD_LABELS;

  /** Ingreso pendiente que se está cobrando en el modal. */
  chargingEntry: EntryResponse | null = null;
  /** Pago cuyo comprobante se está mostrando. */
  receiptPaymentId: number | null = null;
  /** Ingreso pagado cuyo pago se está anulando (solo ADMIN). */
  voidingEntry: EntryResponse | null = null;

  filters = this.fb.nonNullable.group(
    { plate: '', vehicleType: '' as VehicleType | '', status: '' as EntryStatus | '', from: '', to: '' },
    { validators: dateRangeValidator }
  );

  history: EntryHistoryResponse | null = null;
  loading = false;
  error = '';

  private request?: Subscription;

  constructor(
    private entryService: EntryService,
    private fb: FormBuilder,
    private destroyRef: DestroyRef,
    public currentUser: CurrentUserService
  ) {}

  ngOnInit(): void {
    this.load(0);
  }

  search(): void {
    if (this.filters.valid) {
      this.load(0);
    }
  }

  clear(): void {
    this.filters.reset();
    this.load(0);
  }

  load(page: number): void {
    const { plate, vehicleType, status, from, to } = this.filters.getRawValue();

    this.loading = true;
    this.error = '';
    // Solo vale la última búsqueda, aunque otra anterior responda después
    this.request?.unsubscribe();
    this.request = this.entryService
      .findHistory({
        plate: plate.trim(),
        vehicleType: vehicleType || undefined,
        status: status || undefined,
        from: from ? startOfLocalDay(from) : undefined,
        // La API excluye `to`: para incluir el día elegido se pide hasta el inicio del siguiente
        to: to ? startOfLocalDay(to, 1) : undefined,
        page,
        size: PAGE_SIZE
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: history => {
          this.history = history;
          this.loading = false;
        },
        error: err => {
          this.error = apiErrorMessage(err, 'Error al cargar el historial');
          this.loading = false;
        }
      });
  }

  /** Tiempo total, o el que lleva dentro si aún no ha salido. */
  stayOf(entry: EntryResponse): string {
    return formatMinutes(entry.durationMinutes ?? minutesSince(entry.entryTime));
  }

  trackById(_: number, entry: EntryResponse): number {
    return entry.id;
  }

  // ── Cobro de un ingreso pendiente (RF-30) ─────────────────────

  openCharge(entry: EntryResponse): void {
    this.chargingEntry = entry;
  }

  /** Marca la fila como pagada sin volver a pedir la página. */
  onPaid(entryId: number, payment: PaymentResponse): void {
    const { id, kind, amount, method, paidAt, registeredBy } = payment;
    const paidBefore = this.history?.content.find(entry => entry.id === entryId)?.amountPaid ?? 0;
    this.updateEntry(entryId, {
      paymentStatus: 'PAID',
      payment: { id, kind, amount, method, paidAt, registeredBy },
      amountPaid: paidBefore + amount
    });
  }

  closeCharge(paid: boolean): void {
    this.chargingEntry = null;
    // Si no se pagó aquí, otro operario pudo cobrarlo mientras tanto (409): se refresca la página
    if (!paid && this.history) {
      this.load(this.history.page);
    }
  }

  // ── Anulación de un pago (RF-32, solo ADMIN) ──────────────────

  /** El ingreso vuelve a quedar pendiente y se puede cobrar otra vez. */
  /**
   * RF-56: según el pago anulado el ingreso queda sin cobro (seguía dentro), pendiente (ya salió) o pagado con el
   * pago anterior (se anuló el tiempo adicional): se vuelve a pedir la página.
   */
  onVoided(): void {
    this.voidingEntry = null;
    if (this.history) {
      this.load(this.history.page);
    }
  }

  private updateEntry(entryId: number, changes: Partial<EntryResponse>): void {
    if (!this.history) return;
    this.history = {
      ...this.history,
      content: this.history.content.map(entry => (entry.id === entryId ? { ...entry, ...changes } : entry))
    };
  }
}
