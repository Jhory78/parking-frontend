import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { BillingService } from '../../services/billing.service';
import {
  PAYMENT_METHOD_LABELS,
  PaymentResponse,
  REASON_MAX_LENGTH,
  REASON_MIN_LENGTH
} from '../../models/billing.model';
import { EntryResponse } from '../../models/entry.model';
import { apiErrorMessage, apiFieldErrors } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';
import { formatPlate } from '../../utils/plate.utils';

/**
 * RF-32: un administrador anula un pago con su justificación. El pago se conserva marcado como anulado,
 * el ingreso vuelve a quedar pendiente y la anulación queda en la auditoría (RF-33).
 */
@Component({
  selector: 'app-void-payment-dialog',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <div class="pk-backdrop" (click)="close()">
      <form #dialog class="pk-dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="void-title"
            (click)="$event.stopPropagation()" (keydown.escape)="close()" (ngSubmit)="submit()">
        <header class="pk-dialog-head">
          <h3 id="void-title">Anular pago</h3>
          <button type="button" class="pk-icon-btn" (click)="close()" aria-label="Cerrar">
            <span class="material-symbols-outlined">close</span>
          </button>
        </header>
        <p class="pk-dialog-meta" *ngIf="entry.payment as payment">
          <span class="plate-tag">{{ formatPlate(entry.plate) }}</span>
          {{ formatCop(payment.amount) }}<ng-container *ngIf="payment.kind === 'EXTRA'"> de tiempo adicional</ng-container>
          en {{ methodLabels[payment.method] | lowercase }} el {{ payment.paidAt | date: 'dd/MM HH:mm' }}.
          Solo se anula el último pago del ingreso y lo anulado vuelve a quedar por pagar.
        </p>

        <label class="form-label" for="void-reason">Justificación</label>
        <textarea id="void-reason" class="form-control" rows="3" [formControl]="reason"
                  [class.invalid]="reason.invalid && reason.touched" [attr.maxlength]="maxLength"
                  placeholder="Ej.: se registró con el método equivocado"></textarea>
        <span class="hint" *ngIf="reason.invalid && reason.touched">
          Escribe entre {{ minLength }} y {{ maxLength }} caracteres
        </span>
        <p class="alert alert-error" *ngIf="error" role="alert" style="margin-top: 1rem">{{ error }}</p>

        <div class="pk-dialog-actions">
          <button type="button" class="btn btn-outlined" (click)="close()">Cancelar</button>
          <button type="submit" class="btn btn-danger" [disabled]="saving">
            <span class="material-symbols-outlined">block</span>
            {{ saving ? 'Anulando...' : 'Anular pago' }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class VoidPaymentDialogComponent implements AfterViewInit {
  /** Ingreso pagado: `payment` no es null. */
  @Input({ required: true }) entry!: EntryResponse;
  @Output() voided = new EventEmitter<PaymentResponse>();
  @Output() closed = new EventEmitter<void>();

  @ViewChild('dialog', { read: ElementRef }) private dialog!: ElementRef<HTMLElement>;

  readonly formatCop = formatCop;
  readonly formatPlate = formatPlate;
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly minLength = REASON_MIN_LENGTH;
  readonly maxLength = REASON_MAX_LENGTH;

  readonly reason = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.maxLength(REASON_MAX_LENGTH),
      control => (control.value.trim().length < REASON_MIN_LENGTH ? { minlength: true } : null)
    ]
  });
  saving = false;
  error = '';

  constructor(private billingService: BillingService) {}

  ngAfterViewInit(): void {
    this.dialog.nativeElement.querySelector('textarea')?.focus();
  }

  submit(): void {
    const payment = this.entry.payment;
    if (!payment || this.saving) return;
    if (this.reason.invalid) {
      this.reason.markAsTouched();
      return;
    }

    this.saving = true;
    this.error = '';
    this.billingService.voidPayment(payment.id, this.reason.value.trim()).subscribe({
      next: voided => {
        this.saving = false;
        this.voided.emit(voided);
      },
      error: err => {
        this.saving = false;
        this.error = apiFieldErrors(err)['reason'] ?? apiErrorMessage(err, 'No se pudo anular el pago');
      }
    });
  }

  close(): void {
    if (!this.saving) {
      this.closed.emit();
    }
  }
}
