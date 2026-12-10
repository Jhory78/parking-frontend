import { Component, DestroyRef, HostListener, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subscription } from 'rxjs';
import { EntryService } from '../../services/entry.service';
import { EntryHistoryResponse, EntryResponse, VEHICLE_TYPE_SINGULAR_LABELS } from '../../models/entry.model';
import { ExitChargeComponent } from '../../component/exit-charge/exit-charge.component';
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

/** Historial de ingresos (RF-10), incluidos los vehículos que ya salieron, con el estado de su pago (RF-30). */
@Component({
  selector: 'app-historial',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, ExitChargeComponent],
  templateUrl: './historial.component.html',
  styleUrls: ['./historial.component.css']
})
export class HistorialComponent implements OnInit {
  readonly singularLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly formatPlate = formatPlate;
  readonly formatCop = formatCop;
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly paymentMethodLabels = PAYMENT_METHOD_LABELS;

  /** Ingreso pendiente que se está cobrando en el modal. */
  chargingEntry: EntryResponse | null = null;
  paidInDialog = false;

  filters = this.fb.nonNullable.group(
    { plate: '', from: '', to: '' },
    { validators: dateRangeValidator }
  );

  history: EntryHistoryResponse | null = null;
  loading = false;
  error = '';

  private request?: Subscription;

  constructor(
    private entryService: EntryService,
    private fb: FormBuilder,
    private destroyRef: DestroyRef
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
    const { plate, from, to } = this.filters.getRawValue();

    this.loading = true;
    this.error = '';
    // Solo vale la última búsqueda, aunque otra anterior responda después
    this.request?.unsubscribe();
    this.request = this.entryService
      .findHistory({
        plate: plate.trim(),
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
    this.paidInDialog = false;
  }

  /** Marca la fila como pagada sin volver a pedir la página. */
  onPaid(entryId: number, payment: PaymentResponse): void {
    this.paidInDialog = true;
    if (!this.history) return;

    const { id, method, paidAt, registeredBy } = payment;
    this.history = {
      ...this.history,
      content: this.history.content.map(entry => entry.id === entryId
        ? { ...entry, paymentStatus: 'PAID' as const, payment: { id, method, paidAt, registeredBy } }
        : entry)
    };
  }

  @HostListener('document:keydown.escape')
  closeCharge(): void {
    if (!this.chargingEntry) return;
    this.chargingEntry = null;
    // Si no se pagó aquí, otro operario pudo cobrarlo mientras tanto (409): se refresca la página
    if (!this.paidInDialog && this.history) {
      this.load(this.history.page);
    }
  }
}
