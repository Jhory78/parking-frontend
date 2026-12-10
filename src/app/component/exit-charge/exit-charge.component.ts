import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BillingService } from '../../services/billing.service';
import {
  ChargeSummary,
  PAYMENT_METHOD_ICONS,
  PAYMENT_METHOD_LABELS,
  PaymentMethod,
  PaymentResponse,
  RATE_TYPE_LABELS
} from '../../models/billing.model';
import { EntryResponse } from '../../models/entry.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';

/**
 * Resumen del cobro de una salida (RF-28, RF-29) y registro de su pago (RF-30).
 * Se crea con cada salida: el estado del pago no se reutiliza entre ingresos.
 */
@Component({
  selector: 'app-exit-charge',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './exit-charge.component.html',
  styleUrls: ['./exit-charge.component.css']
})
export class ExitChargeComponent {
  /** Ingreso cerrado, con `charge`. */
  @Input({ required: true }) entry!: EntryResponse;
  @Output() paid = new EventEmitter<PaymentResponse>();
  @Output() dismissed = new EventEmitter<void>();

  readonly formatCop = formatCop;
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly methods: PaymentMethod[] = ['CASH', 'CARD', 'TRANSFER'];
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly methodIcons = PAYMENT_METHOD_ICONS;

  method: PaymentMethod = 'CASH';
  paying = false;
  error = '';
  payment: PaymentResponse | null = null;

  constructor(private billingService: BillingService) {}

  get charge(): ChargeSummary | null {
    return this.entry.charge;
  }

  selectMethod(method: PaymentMethod): void {
    this.method = method;
    this.error = '';
  }

  /** El monto no se envía: el backend usa el que calculó en la salida. */
  pay(): void {
    if (!this.charge || this.paying || this.payment) return;

    this.paying = true;
    this.error = '';

    this.billingService.registerPayment({ entryId: this.entry.id, method: this.method }).subscribe({
      next: payment => {
        this.paying = false;
        this.payment = payment;
        this.paid.emit(payment);
      },
      error: err => {
        this.paying = false;
        this.error = apiErrorMessage(err, 'No se pudo registrar el pago');
      }
    });
  }
}
