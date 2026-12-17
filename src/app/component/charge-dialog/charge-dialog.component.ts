import { AfterViewInit, Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ExitChargeComponent } from '../exit-charge/exit-charge.component';
import { EntryResponse } from '../../models/entry.model';
import { AmountDue, PaymentResponse } from '../../models/billing.model';
import { formatPlate } from '../../utils/plate.utils';
import { formatMinutes } from '../../utils/time.utils';

/**
 * Modal para cobrar (RF-30). RF-56: con `due` cobra al vehículo que va a salir y, ya pagado, ofrece registrar
 * su salida (`exit`); sin `due` cobra un ingreso cerrado y pendiente, desde el historial o desde una plaza
 * "por pagar" del mapa. Se cierra con Escape, con el fondo o con el botón; `closed` dice si se pagó aquí.
 */
@Component({
  selector: 'app-charge-dialog',
  standalone: true,
  imports: [CommonModule, ExitChargeComponent],
  template: `
    <div class="pk-backdrop" (click)="close()">
      <div #dialog class="pk-dialog" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="charge-title"
           (click)="$event.stopPropagation()" (keydown.escape)="close()">
        <header class="pk-dialog-head">
          <h3 id="charge-title">Cobrar <span class="plate-tag">{{ formatPlate(entry.plate) }}</span></h3>
          <button type="button" class="pk-icon-btn" (click)="close()" aria-label="Cerrar">
            <span class="material-symbols-outlined">close</span>
          </button>
        </header>
        <p class="pk-dialog-meta" *ngIf="entry.exitTime; else inside">
          Plaza {{ entry.space.code }} · {{ entry.entryTime | date: 'dd/MM HH:mm' }} a
          {{ entry.exitTime | date: 'dd/MM HH:mm' }} · {{ stay }}
        </p>
        <ng-template #inside>
          <p class="pk-dialog-meta">
            Plaza {{ entry.space.code }} · dentro desde las {{ entry.entryTime | date: 'dd/MM HH:mm' }}
          </p>
        </ng-template>

        <app-exit-charge [entry]="entry" [due]="due" [dismissible]="false" (paid)="onPaid($event)"></app-exit-charge>

        <div class="pk-dialog-actions">
          <button type="button" class="btn btn-outlined" (click)="close()">
            {{ paidHere ? (due ? 'Después' : 'Listo') : 'Cancelar' }}
          </button>
          <button type="button" class="btn btn-primary" *ngIf="due && paidHere" (click)="exit.emit()">
            <span class="material-symbols-outlined">logout</span>
            Registrar salida
          </button>
        </div>
      </div>
    </div>
  `
})
export class ChargeDialogComponent implements AfterViewInit {
  @Input({ required: true }) entry!: EntryResponse;
  /** RF-56: lo que debe el vehículo que va a salir; null para un ingreso cerrado y pendiente. */
  @Input() due: AmountDue | null = null;
  @Output() paid = new EventEmitter<PaymentResponse>();
  /** `true` si se pagó en el diálogo. */
  @Output() closed = new EventEmitter<boolean>();
  /** RF-56: el vehículo ya pagó y el operario registra su salida. */
  @Output() exit = new EventEmitter<void>();

  @ViewChild('dialog') private dialog!: ElementRef<HTMLElement>;

  readonly formatPlate = formatPlate;
  paidHere = false;

  get stay(): string {
    return formatMinutes(this.entry.durationMinutes ?? 0);
  }

  /** El foco dentro del diálogo hace que Escape llegue a él. */
  ngAfterViewInit(): void {
    this.dialog.nativeElement.focus();
  }

  onPaid(payment: PaymentResponse): void {
    this.paidHere = true;
    this.paid.emit(payment);
  }

  close(): void {
    this.closed.emit(this.paidHere);
  }
}
