import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, concat, interval, last } from 'rxjs';
import { CurrentUserService } from '../../core/users/current-user.service';
import { BillingService } from '../../services/billing.service';
import {
  HOLIDAY_NAME_MAX_LENGTH,
  MAX_TARIFF_AMOUNT,
  RATE_TYPE_LABELS,
  RateType,
  TariffResponse,
  UpdateVehicleRatesRequest,
  VehicleRates
} from '../../models/billing.model';
import { VEHICLE_TYPE_SINGULAR_LABELS } from '../../models/entry.model';
import { VehicleType } from '../../models/parking.model';
import { apiErrorMessage, apiFieldErrors } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';

/** `applicableNow` cambia a las horas del horario nocturno y a medianoche. */
const REFRESH_MS = 60_000;

/** Festivos que ve el operario; el administrador ve todos para poder quitarlos. */
const HOLIDAYS_SHOWN = 6;

type RateField = keyof UpdateVehicleRatesRequest;

const RATE_FIELD: Record<RateType, RateField> = {
  STANDARD: 'standard',
  NIGHT: 'night',
  HOLIDAY: 'holiday'
};

type Section = 'rates' | 'rules' | 'holidays';

interface RulesDraft {
  nightStart: string;
  nightEnd: string;
  minimumCharge: number | null;
}

/**
 * Tarifa vigente (RF-27). El administrador la configura aquí (RF-35 a RF-39):
 * valores por tipo de vehículo, horario nocturno, tarifa mínima y festivos.
 */
@Component({
  selector: 'app-tarifas',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './tarifas.component.html',
  styleUrls: ['./tarifas.component.css']
})
export class TarifasComponent implements OnInit {
  readonly rateTypes: RateType[] = ['STANDARD', 'NIGHT', 'HOLIDAY'];
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly vehicleLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly maxAmount = MAX_TARIFF_AMOUNT;
  readonly holidayNameMax = HOLIDAY_NAME_MAX_LENGTH;
  readonly formatCop = formatCop;

  tariff: TariffResponse | null = null;
  loading = true;
  error = '';
  notice = '';

  /** Borradores de edición; null cuando la sección no se está editando. */
  ratesDraft: Record<VehicleType, UpdateVehicleRatesRequest> | null = null;
  rulesDraft: RulesDraft | null = null;
  holidayDraft = { date: '', name: '' };

  saving: Section | null = null;
  removingDate: string | null = null;
  formErrors: Partial<Record<Section, string>> = {};

  constructor(
    private billingService: BillingService,
    private currentUser: CurrentUserService,
    private destroyRef: DestroyRef
  ) {}

  get isAdmin(): boolean {
    return this.currentUser.hasRole('ADMIN');
  }

  ngOnInit(): void {
    this.load();
    interval(REFRESH_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.load());
  }

  load(): void {
    this.billingService
      .getTariff()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: tariff => {
          this.tariff = tariff;
          this.loading = false;
          this.error = '';
        },
        error: err => {
          this.error = apiErrorMessage(err, 'Error al cargar las tarifas');
          this.loading = false;
        }
      });
  }

  rateOf(rates: VehicleRates, type: RateType): number {
    return rates[RATE_FIELD[type]];
  }

  fieldOf(type: RateType): RateField {
    return RATE_FIELD[type];
  }

  get holidays(): { date: string; name: string }[] {
    const all = this.tariff?.upcomingHolidays ?? [];
    return this.isAdmin ? all : all.slice(0, HOLIDAYS_SHOWN);
  }

  // ---------- RF-35, RF-36: valores por tipo de vehículo ----------

  startEditRates(): void {
    if (!this.tariff) return;
    const draft = {} as Record<VehicleType, UpdateVehicleRatesRequest>;
    for (const { vehicleType, standard, night, holiday } of this.tariff.rates) {
      draft[vehicleType] = { standard, night, holiday };
    }
    this.ratesDraft = draft;
    this.clearMessages('rates');
  }

  cancelRates(): void {
    this.ratesDraft = null;
    this.formErrors.rates = '';
  }

  saveRates(): void {
    if (!this.tariff || !this.ratesDraft) return;
    const draft = this.ratesDraft;
    const values = Object.values(draft).flatMap(rates => Object.values(rates));
    if (!values.every(value => this.isValidAmount(value))) {
      this.formErrors.rates = `Cada valor debe ser un número entero entre $0 y ${formatCop(MAX_TARIFF_AMOUNT)}.`;
      return;
    }
    const changed = this.tariff.rates.filter(current =>
      this.rateTypes.some(type => draft[current.vehicleType][RATE_FIELD[type]] !== this.rateOf(current, type))
    );
    this.save(
      'rates',
      changed.map(current => this.billingService.updateVehicleRates(current.vehicleType, draft[current.vehicleType])),
      'Tarifas por hora guardadas.',
      () => (this.ratesDraft = null)
    );
  }

  // ---------- RF-37, RF-39: horario nocturno y tarifa mínima ----------

  startEditRules(): void {
    if (!this.tariff) return;
    const { nightStart, nightEnd, minimumCharge } = this.tariff;
    this.rulesDraft = { nightStart, nightEnd, minimumCharge };
    this.clearMessages('rules');
  }

  cancelRules(): void {
    this.rulesDraft = null;
    this.formErrors.rules = '';
  }

  saveRules(): void {
    if (!this.tariff || !this.rulesDraft) return;
    const { nightStart, nightEnd, minimumCharge } = this.rulesDraft;
    if (!nightStart || !nightEnd) {
      this.formErrors.rules = 'Indica la hora de inicio y de fin del horario nocturno.';
      return;
    }
    if (nightStart === nightEnd) {
      this.formErrors.rules = 'El horario nocturno debe terminar a una hora distinta de la de inicio.';
      return;
    }
    if (!this.isValidAmount(minimumCharge)) {
      this.formErrors.rules = `La tarifa mínima debe ser un número entero entre $0 y ${formatCop(MAX_TARIFF_AMOUNT)}.`;
      return;
    }
    const requests: Observable<TariffResponse>[] = [];
    if (nightStart !== this.tariff.nightStart || nightEnd !== this.tariff.nightEnd) {
      requests.push(this.billingService.updateNightRange({ nightStart, nightEnd }));
    }
    if (minimumCharge !== this.tariff.minimumCharge) {
      requests.push(this.billingService.updateMinimumCharge(minimumCharge as number));
    }
    this.save('rules', requests, 'Reglas de cobro guardadas.', () => (this.rulesDraft = null));
  }

  // ---------- RF-38: festivos ----------

  addHoliday(): void {
    const date = this.holidayDraft.date;
    const name = this.holidayDraft.name.trim();
    this.clearMessages('holidays');
    if (!date || !name) {
      this.formErrors.holidays = 'Indica la fecha y el nombre del festivo.';
      return;
    }
    this.save('holidays', [this.billingService.addHoliday({ date, name })], `Festivo agregado: ${name}.`, () => {
      this.holidayDraft = { date: '', name: '' };
    });
  }

  removeHoliday(holiday: { date: string; name: string }): void {
    if (this.removingDate) return;
    this.clearMessages('holidays');
    this.removingDate = holiday.date;
    this.billingService
      .removeHoliday(holiday.date)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: tariff => {
          this.tariff = tariff;
          this.removingDate = null;
          this.notice = `Festivo quitado: ${holiday.name}.`;
        },
        error: err => {
          this.removingDate = null;
          this.formErrors.holidays = apiErrorMessage(err, 'No se pudo quitar el festivo');
          this.load();
        }
      });
  }

  // ---------- Común ----------

  /**
   * Envía los cambios uno tras otro (cada uno queda en la auditoría) y muestra la tarifa
   * que devuelve el último. Si no hubo cambios, solo cierra la edición.
   */
  private save(section: Section, requests: Observable<TariffResponse>[], notice: string, done: () => void): void {
    if (!requests.length) {
      done();
      return;
    }
    this.saving = section;
    this.formErrors[section] = '';
    concat(...requests)
      .pipe(last(), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: tariff => {
          this.tariff = tariff;
          this.saving = null;
          this.notice = notice;
          done();
        },
        error: err => {
          this.saving = null;
          const fieldError = Object.values(apiFieldErrors(err))[0];
          this.formErrors[section] = fieldError ?? apiErrorMessage(err, 'No se pudieron guardar los cambios');
          // Si falló a mitad de camino, parte de los cambios ya quedó guardada.
          this.load();
        }
      });
  }

  private clearMessages(section: Section): void {
    this.notice = '';
    this.formErrors[section] = '';
  }

  private isValidAmount(value: number | null): boolean {
    return value !== null && Number.isInteger(value) && value >= 0 && value <= MAX_TARIFF_AMOUNT;
  }

  /**
   * `2026-12-25` → `vie, 25 dic 2026`. Se arma como fecha local: con el pipe `date`
   * la cadena se leería como medianoche UTC y en Colombia mostraría el día anterior.
   */
  formatHoliday(date: string): string {
    const [year, month, day] = date.split('-').map(Number);
    return new Date(year, month - 1, day).toLocaleDateString('es-CO', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  }

  /** `19:00` → `7:00 p. m.` */
  formatTime(time: string): string {
    const [hours, minutes] = time.split(':').map(Number);
    return new Date(2000, 0, 1, hours, minutes).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  }
}
