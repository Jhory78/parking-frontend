import { Component, DestroyRef, OnInit, computed, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { OccupancyStreamService } from '../../core/spaces/occupancy-stream.service';
import { ConfirmDialogService } from '../../core/feedback/confirm-dialog.service';
import { ChargeDialogComponent } from '../../component/charge-dialog/charge-dialog.component';
import { EntryResponse, VehicleStatusResponse } from '../../models/entry.model';
import { EntryService } from '../../services/entry.service';
import { SpaceService } from '../../services/space.service';
import {
  SpaceResponse,
  SpaceStatus,
  VEHICLE_TYPE_LABELS,
  VehicleType
} from '../../models/parking.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatPlate } from '../../utils/plate.utils';

/** Tiempo que una plaza queda resaltada después de cambiar de estado. */
const FLASH_MS = 1600;

/** Plazas de un tipo de vehículo, separadas por estado para pintarlas distinto. */
interface Zone {
  type: VehicleType;
  icon: string;
  range: string;
  total: number;
  occupied: SpaceResponse[];
  available: SpaceResponse[];
}

/**
 * Mapa de espacios (RF-18) agrupado por tipo de vehículo (RF-17).
 * Cada cambio, propio o de otro operario, llega por el stream (RF-16).
 */
@Component({
  selector: 'app-parking',
  standalone: true,
  imports: [CommonModule, ChargeDialogComponent],
  templateUrl: './parking.component.html',
  styleUrls: ['./parking.component.css']
})
export class ParkingComponent implements OnInit {
  readonly vehicleTypeLabels = VEHICLE_TYPE_LABELS;
  readonly vehicleTypes: VehicleType[] = ['CAR', 'MOTORCYCLE'];

  readonly spaces = signal<SpaceResponse[]>([]);
  readonly selectedType = signal<VehicleType | null>(null);
  /** Plazas que acaban de cambiar, para resaltarlas un instante. */
  readonly flashing = signal<ReadonlySet<number>>(new Set());

  readonly zones = computed<Zone[]>(() => {
    const selected = this.selectedType();
    return this.vehicleTypes
      .filter(type => !selected || type === selected)
      .map(type => {
        // El backend ya las entrega ordenadas por código
        const spaces = this.spaces().filter(space => space.vehicleType === type);
        return {
          type,
          icon: type === 'CAR' ? 'directions_car' : 'two_wheeler',
          range: spaces.length ? `${spaces[0].code} a ${spaces[spaces.length - 1].code}` : '',
          total: spaces.length,
          occupied: spaces.filter(space => space.status === 'OCCUPIED'),
          available: spaces.filter(space => space.status === 'AVAILABLE')
        };
      })
      .filter(zone => zone.total > 0);
  });

  loading = true;
  updatingSpaceId: number | null = null;
  /** Ingreso de una plaza "por pagar" que se está cobrando (RF-34). */
  chargingEntry: EntryResponse | null = null;
  /** RF-56: vehículo que debe pagar antes de salir de su plaza. */
  checkout: { status: VehicleStatusResponse; space: SpaceResponse } | null = null;
  error = '';

  readonly formatPlate = formatPlate;

  constructor(
    private spaceService: SpaceService,
    private entryService: EntryService,
    public stream: OccupancyStreamService,
    private confirmDialog: ConfirmDialogService,
    private destroyRef: DestroyRef
  ) {}

  ngOnInit(): void {
    this.loadSpaces();
    if (!this.stream.occupancy()) {
      this.stream.refresh();
    }

    this.stream.spaceChanges$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(changed => {
        this.replaceSpace(changed);
        this.flash(changed.id);
      });
  }

  loadSpaces(): void {
    this.loading = true;
    this.spaceService.findSpaces().subscribe({
      next: spaces => {
        this.spaces.set(spaces);
        this.loading = false;
      },
      error: err => {
        this.error = apiErrorMessage(err, 'Error al cargar los espacios');
        this.loading = false;
      }
    });
  }

  selectType(type: VehicleType | null): void {
    this.selectedType.set(type);
  }

  /** Marca el espacio como ocupado o disponible (RF-16). */
  async toggleStatus(space: SpaceResponse): Promise<void> {
    const newStatus: SpaceStatus = space.status === 'AVAILABLE' ? 'OCCUPIED' : 'AVAILABLE';
    const occupying = newStatus === 'OCCUPIED';
    const action = occupying ? 'marcar como ocupado' : 'liberar';
    const accepted = await this.confirmDialog.confirm({
      title: occupying ? `Ocupar el espacio ${space.code}` : `Liberar el espacio ${space.code}`,
      message: occupying
        ? 'El espacio quedará marcado como ocupado y no se asignará a nuevos ingresos.'
        : space.awaitingPayment && space.currentPlate
          ? `${formatPlate(space.currentPlate)} salió sin pagar. El espacio quedará disponible y el cobro seguirá `
            + 'pendiente en el historial.'
          : 'El espacio quedará disponible para nuevos ingresos.',
      confirmText: occupying ? 'Marcar como ocupado' : 'Liberar espacio',
      icon: occupying ? 'local_parking' : 'lock_open'
    });
    if (!accepted) {
      return;
    }

    this.error = '';
    this.updatingSpaceId = space.id;
    this.spaceService.changeStatus(space.id, newStatus).subscribe({
      next: updated => {
        this.replaceSpace(updated);
        this.flash(updated.id);
        this.updatingSpaceId = null;
      },
      error: err => {
        // 409: otro operario lo cambió antes; se recarga para ver el estado real
        this.error = apiErrorMessage(err, `No se pudo ${action} el espacio`);
        this.updatingSpaceId = null;
        this.loadSpaces();
      }
    });
  }

  /**
   * Plaza con vehículo registrado por placa: se libera con su salida, no con el
   * PATCH manual (el backend respondería 409). RF-56: si debe algo, primero se cobra.
   */
  registerExit(space: SpaceResponse): void {
    const plate = space.currentPlate;
    if (!plate) {
      return;
    }
    this.error = '';
    this.updatingSpaceId = space.id;
    this.entryService.getVehicleStatus(plate).subscribe({
      next: status => {
        this.updatingSpaceId = null;
        if (status.amountDue) {
          this.checkout = { status, space };
        } else {
          this.confirmAndExit(space, plate);
        }
      },
      error: err => {
        this.updatingSpaceId = null;
        this.error = apiErrorMessage(err, 'No se pudo consultar el vehículo');
      }
    });
  }

  /** RF-56: el vehículo ya pagó en el diálogo y sale. */
  exitAfterPayment(): void {
    const checkout = this.checkout;
    this.checkout = null;
    if (checkout) {
      this.exit(checkout.space, checkout.status.plate);
    }
  }

  private async confirmAndExit(space: SpaceResponse, plate: string): Promise<void> {
    const accepted = await this.confirmDialog.confirm({
      title: 'Registrar salida',
      message: `¿Registrar la salida de ${formatPlate(plate)} de la plaza ${space.code}?`,
      confirmText: 'Registrar salida',
      icon: 'logout'
    });
    if (accepted) {
      this.exit(space, plate);
    }
  }

  private exit(space: SpaceResponse, plate: string): void {
    this.error = '';
    this.updatingSpaceId = space.id;
    // La plaza liberada llega por el stream
    this.entryService.registerExit(plate).subscribe({
      next: () => (this.updatingSpaceId = null),
      error: err => {
        this.error = apiErrorMessage(err, 'No se pudo registrar la salida');
        this.updatingSpaceId = null;
        this.loadSpaces();
      }
    });
  }

  /**
   * RF-34: cobra el ingreso que dejó la plaza "por pagar". La plaza no guarda el ingreso, así que se busca en el
   * historial por placa: el cerrado y pendiente de esta plaza con la misma hora de ingreso.
   */
  chargeSpace(space: SpaceResponse): void {
    const plate = space.currentPlate;
    if (!plate) return;

    this.error = '';
    this.updatingSpaceId = space.id;
    this.entryService.findHistory({ plate, page: 0, size: 20 }).subscribe({
      next: history => {
        this.updatingSpaceId = null;
        const pending = history.content.filter(entry => entry.paymentStatus === 'PENDING'
          && entry.space.id === space.id && entry.plate === plate);
        const entry = pending.find(candidate => candidate.entryTime === space.occupiedSince) ?? pending[0];
        if (entry) {
          this.chargingEntry = entry;
        } else {
          this.error = `No se encontró el cobro pendiente de ${formatPlate(plate)}; revisa el historial.`;
        }
      },
      error: err => {
        this.updatingSpaceId = null;
        this.error = apiErrorMessage(err, 'No se pudo cargar el cobro');
      }
    });
  }

  private replaceSpace(changed: SpaceResponse): void {
    this.spaces.update(spaces => spaces.map(space => (space.id === changed.id ? changed : space)));
  }

  private flash(spaceId: number): void {
    this.flashing.update(ids => new Set(ids).add(spaceId));
    setTimeout(() => {
      this.flashing.update(ids => {
        const next = new Set(ids);
        next.delete(spaceId);
        return next;
      });
    }, FLASH_MS);
  }
}
