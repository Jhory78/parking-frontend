import { AfterViewInit, Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BillingService } from '../../services/billing.service';
import {
  PAYMENT_KIND_LABELS,
  PAYMENT_METHOD_LABELS,
  RATE_TYPE_LABELS,
  ReceiptResponse
} from '../../models/billing.model';
import { VEHICLE_TYPE_SINGULAR_LABELS } from '../../models/entry.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';
import { formatPlate } from '../../utils/plate.utils';
import { formatMinutes } from '../../utils/time.utils';

/**
 * Comprobante de pago (RF-31), para mostrar al usuario e imprimir. Un pago anulado lo muestra marcado como
 * ANULADO. Se apila sobre otros modales (por ejemplo el de cobro).
 */
@Component({
  selector: 'app-receipt',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './receipt.component.html',
  styleUrls: ['./receipt.component.css']
})
export class ReceiptComponent implements OnInit, AfterViewInit {
  @Input({ required: true }) paymentId!: number;
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialog') private dialog!: ElementRef<HTMLElement>;

  readonly formatCop = formatCop;
  readonly formatPlate = formatPlate;
  readonly formatMinutes = formatMinutes;
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly kindLabels = PAYMENT_KIND_LABELS;
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly vehicleTypeLabels = VEHICLE_TYPE_SINGULAR_LABELS;

  receipt: ReceiptResponse | null = null;
  loading = true;
  error = '';

  constructor(private billingService: BillingService) {}

  ngOnInit(): void {
    this.billingService.getReceipt(this.paymentId).subscribe({
      next: receipt => {
        this.receipt = receipt;
        this.loading = false;
      },
      error: err => {
        this.error = apiErrorMessage(err, 'No se pudo cargar el comprobante');
        this.loading = false;
      }
    });
  }

  ngAfterViewInit(): void {
    this.dialog.nativeElement.focus();
  }

  print(): void {
    window.print();
  }

  /** No deja que el Escape o el clic lleguen al modal que esté debajo. */
  close(event?: Event): void {
    event?.stopPropagation();
    this.closed.emit();
  }
}
