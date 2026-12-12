import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ShiftService } from '../../services/shift.service';
import { CurrentUserService } from '../../core/users/current-user.service';
import { ConfirmDialogService } from '../../core/feedback/confirm-dialog.service';
import {
  SHIFT_NOTES_MAX_LENGTH,
  ShiftClosurePage,
  ShiftClosureResponse,
  ShiftSummary
} from '../../models/shift.model';
import { PAYMENT_METHOD_LABELS } from '../../models/billing.model';
import { VEHICLE_TYPE_SINGULAR_LABELS } from '../../models/entry.model';
import { ExportFormat } from '../../models/report.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { blobErrorMessage, fileNameOf, saveBlob } from '../../utils/download.utils';
import { formatCop } from '../../utils/money.utils';
import { formatPlate } from '../../utils/plate.utils';

const PAGE_SIZE = 10;

/**
 * Cierre de turno (RF-53): el usuario ve lo que hizo desde su cierre anterior, declara el efectivo que entrega
 * y cierra. Debajo, los cierres entregados (todos para un ADMIN), descargables en PDF o Excel.
 */
@Component({
  selector: 'app-turno',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './turno.component.html',
  styleUrls: ['./turno.component.css']
})
export class TurnoComponent implements OnInit {
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly typeLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly notesMax = SHIFT_NOTES_MAX_LENGTH;
  readonly formatCop = formatCop;
  readonly formatPlate = formatPlate;

  shift: ShiftSummary | null = null;
  loading = true;
  error = '';

  cashCounted: number | null = null;
  notes = '';
  closing = false;
  closeError = '';
  /** El cierre recién hecho, para descargarlo. */
  justClosed: ShiftClosureResponse | null = null;

  closures: ShiftClosurePage | null = null;
  closuresError = '';
  /** `id-formato` de la descarga en curso. */
  downloading = '';

  constructor(
    private shiftService: ShiftService,
    public currentUser: CurrentUserService,
    private confirmDialog: ConfirmDialogService,
    private destroyRef: DestroyRef
  ) {}

  get isAdmin(): boolean {
    return this.currentUser.hasRole('ADMIN');
  }

  get isEmpty(): boolean {
    return !this.shift || (!this.shift.movements.length && !this.shift.payments.length);
  }

  /** Contado menos esperado; null si no se ha escrito el efectivo contado. */
  get difference(): number | null {
    return this.shift && this.cashCounted !== null && this.cashCounted !== undefined
      ? this.cashCounted - this.shift.expectedCash
      : null;
  }

  ngOnInit(): void {
    this.loadShift();
    this.loadClosures(0);
  }

  loadShift(): void {
    this.loading = true;
    this.shiftService
      .current()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: shift => {
          this.shift = shift;
          this.loading = false;
          this.error = '';
        },
        error: err => {
          this.error = apiErrorMessage(err, 'No se pudo cargar el turno');
          this.loading = false;
        }
      });
  }

  loadClosures(page: number): void {
    this.shiftService
      .closures(page, PAGE_SIZE)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: closures => {
          this.closures = closures;
          this.closuresError = '';
        },
        error: err => (this.closuresError = apiErrorMessage(err, 'No se pudieron cargar los cierres'))
      });
  }

  async close(): Promise<void> {
    if (!this.shift || this.isEmpty || this.closing) return;
    if (this.cashCounted !== null && (this.cashCounted < 0 || !Number.isInteger(this.cashCounted))) {
      this.closeError = 'El efectivo contado debe ser un número entero, sin negativos.';
      return;
    }
    const difference = this.difference;
    const confirmed = await this.confirmDialog.confirm({
      title: 'Cerrar el turno',
      message: difference !== null && difference !== 0
        ? `El efectivo contado ${difference < 0 ? 'tiene un faltante' : 'tiene un sobrante'} de ${formatCop(Math.abs(difference))}. `
          + 'El cierre no se puede deshacer.'
        : 'Se guardarán los totales del turno y empezará uno nuevo. El cierre no se puede deshacer.',
      confirmText: 'Cerrar turno',
      icon: 'assignment_turned_in'
    });
    if (!confirmed) return;

    this.closing = true;
    this.closeError = '';
    this.shiftService
      .close({ cashCounted: this.cashCounted, notes: this.notes.trim() || null })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: closure => {
          this.closing = false;
          this.justClosed = closure;
          this.cashCounted = null;
          this.notes = '';
          this.loadShift();
          this.loadClosures(0);
        },
        error: err => {
          this.closing = false;
          this.closeError = apiErrorMessage(err, 'No se pudo cerrar el turno');
          this.loadShift();
        }
      });
  }

  download(closure: ShiftClosureResponse, format: ExportFormat): void {
    if (this.downloading) return;
    this.downloading = `${closure.id}-${format}`;
    this.shiftService
      .export(closure.id, format)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.downloading = '';
          if (response.body) {
            saveBlob(response.body, fileNameOf(response, `cierre-turno_${closure.id}.${format}`));
          }
        },
        error: async err => {
          this.downloading = '';
          this.closuresError = await blobErrorMessage(err, 'No se pudo descargar el cierre');
        }
      });
  }

  isDownloading(closure: ShiftClosureResponse, format: ExportFormat): boolean {
    return this.downloading === `${closure.id}-${format}`;
  }
}
