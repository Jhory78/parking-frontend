import { Component, DestroyRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { HttpErrorResponse } from '@angular/common/http';
import { Subscription } from 'rxjs';
import { EntryService } from '../../services/entry.service';
import { VEHICLE_STATE_LABELS, VEHICLE_TYPE_SINGULAR_LABELS, VehicleStatusResponse } from '../../models/entry.model';
import { PAYMENT_METHOD_LABELS } from '../../models/billing.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';
import { formatPlate, isValidPlate, normalizePlate } from '../../utils/plate.utils';
import { formatMinutes } from '../../utils/time.utils';

const STATE_ICONS = {
  INSIDE: 'local_parking',
  READY_TO_LEAVE: 'check_circle',
  AWAITING_PAYMENT: 'pending_actions',
  LEFT: 'logout'
} as const;

/** RF-47: dónde está un vehículo ahora (plaza) y desde cuándo, buscándolo por placa. */
@Component({
  selector: 'app-vehicle-lookup',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './vehicle-lookup.component.html',
  styleUrls: ['./vehicle-lookup.component.css']
})
export class VehicleLookupComponent {
  readonly stateLabels = VEHICLE_STATE_LABELS;
  readonly stateIcons = STATE_ICONS;
  readonly typeLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly paymentMethodLabels = PAYMENT_METHOD_LABELS;
  readonly formatPlate = formatPlate;
  readonly formatCop = formatCop;
  readonly formatMinutes = formatMinutes;

  plate = '';
  result: VehicleStatusResponse | null = null;
  loading = false;
  error = '';
  /** Placa buscada que no tiene registros. */
  notFound = '';

  private request?: Subscription;

  constructor(private entryService: EntryService, private destroyRef: DestroyRef) {}

  search(): void {
    const plate = normalizePlate(this.plate);
    this.result = null;
    this.notFound = '';
    if (!isValidPlate(plate)) {
      this.error = 'La placa debe tener entre 4 y 8 letras o números.';
      return;
    }

    this.loading = true;
    this.error = '';
    this.request?.unsubscribe();
    this.request = this.entryService
      .getVehicleStatus(plate)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: result => {
          this.result = result;
          this.loading = false;
        },
        error: err => {
          this.loading = false;
          if (err instanceof HttpErrorResponse && err.status === 404) {
            this.notFound = formatPlate(plate);
          } else {
            this.error = apiErrorMessage(err, 'No se pudo consultar el vehículo');
          }
        }
      });
  }

  clear(): void {
    this.request?.unsubscribe();
    this.plate = '';
    this.result = null;
    this.error = '';
    this.notFound = '';
    this.loading = false;
  }
}
