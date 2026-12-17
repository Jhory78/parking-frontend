import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BillingService } from '../../services/billing.service';
import { ReceiptComponent } from '../receipt/receipt.component';
import {
  AmountDue,
  ChargeSummary,
  EntryPayment,
  PAYMENT_KIND_LABELS,
  PaymentKind,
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
 * Resumen de lo que se debe (RF-28, RF-29), registro de su pago (RF-30) y comprobante (RF-31).
 * <p>
 * RF-56: el vehículo paga antes de salir, la estadía o el tiempo adicional si pasaron los 15 minutos de gracia
 * (`due`), y después tiene hasta `exitDeadline` para salir. Sin `due` cobra el ingreso que salió sin pagar
 * antes de RF-56 o cuyo pago se anuló después de la salida (`entry.charge`).
 */
@Component({
  selector: 'app-exit-charge',
  standalone: true,
  imports: [CommonModule, ReceiptComponent],
  templateUrl: './exit-charge.component.html',
  styleUrls: ['./exit-charge.component.css']
})
export class ExitChargeComponent implements OnInit {
  @Input({ required: true }) entry!: EntryResponse;
  /** Lo que debe el vehículo que está dentro; null para cobrar el ingreso cerrado y pendiente. */
  @Input() due: AmountDue | null = null;
  /** false oculta el enlace "Cerrar" cuando quien lo usa ya tiene su propio botón. */
  @Input() dismissible = true;
  @Output() paid = new EventEmitter<PaymentResponse>();
  @Output() dismissed = new EventEmitter<void>();

  readonly formatCop = formatCop;
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly kindLabels = PAYMENT_KIND_LABELS;
  readonly methods: PaymentMethod[] = ['CASH', 'CARD', 'TRANSFER'];
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly methodIcons = PAYMENT_METHOD_ICONS;

  method: PaymentMethod = 'CASH';
  paying = false;
  error = '';
  payment: EntryPayment | null = null;
  /** RF-56: hasta cuándo puede salir después del pago registrado aquí. */
  exitDeadline: string | null = null;
  showReceipt = false;

  constructor(private billingService: BillingService) {}

  /** Con `due` hay algo por pagar; si no, el ingreso cerrado puede estar ya pagado. */
  ngOnInit(): void {
    this.payment = !this.due && this.entry.paymentStatus === 'PAID' ? this.entry.payment : null;
  }

  get charge(): ChargeSummary | null {
    return this.due?.charge ?? this.entry.charge;
  }

  get kind(): PaymentKind {
    return this.due?.kind ?? 'STAY';
  }

  selectMethod(method: PaymentMethod): void {
    this.method = method;
    this.error = '';
  }

  /** El monto no se envía: el backend cobra lo que se debe en ese momento. */
  pay(): void {
    if (!this.charge || this.paying || this.payment) return;

    this.paying = true;
    this.error = '';

    this.billingService.registerPayment({ entryId: this.entry.id, method: this.method }).subscribe({
      next: payment => {
        this.paying = false;
        const { id, kind, amount, method, paidAt, registeredBy } = payment;
        this.payment = { id, kind, amount, method, paidAt, registeredBy };
        this.exitDeadline = payment.exitDeadline;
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
