import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BillingService } from '../../services/billing.service';
import { ReceiptComponent } from '../receipt/receipt.component';
import {
  ChargeSummary,
  EntryPayment,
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
 * Resumen del cobro de una salida (RF-28, RF-29), registro de su pago (RF-30) y comprobante (RF-31).
 * Sirve justo después de la salida y para cobrar un ingreso pendiente desde el historial.
 */
@Component({
  selector: 'app-exit-charge',
  standalone: true,
  imports: [CommonModule, ReceiptComponent],
  templateUrl: './exit-charge.component.html',
  styleUrls: ['./exit-charge.component.css']
})
export class ExitChargeComponent implements OnInit {
  /** Ingreso cerrado, con `charge`. */
  @Input({ required: true }) entry!: EntryResponse;
  /** false oculta el enlace "Cerrar" cuando quien lo usa ya tiene su propio botón. */
  @Input() dismissible = true;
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
  payment: EntryPayment | null = null;
  showReceipt = false;

  constructor(private billingService: BillingService) {}

  ngOnInit(): void {
    this.payment = this.entry.payment;
  }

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
        const { id, method, paidAt, registeredBy } = payment;
        this.payment = { id, method, paidAt, registeredBy };
        this.paid.emit(payment);
        // RF-31: el comprobante se entrega al usuario apenas paga
        this.showReceipt = true;
      },
      error: err => {
        this.paying = false;
        this.error = apiErrorMessage(err, 'No se pudo registrar el pago');
      }
    });
  }
}
