import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { interval } from 'rxjs';
import { BillingService } from '../../services/billing.service';
import { RATE_TYPE_LABELS, RateType, TariffResponse, VehicleRates } from '../../models/billing.model';
import { VEHICLE_TYPE_SINGULAR_LABELS } from '../../models/entry.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { formatCop } from '../../utils/money.utils';

/** `applicableNow` cambia a las horas del horario nocturno y a medianoche. */
const REFRESH_MS = 60_000;

/** Festivos que se muestran; la API devuelve todos los que quedan. */
const HOLIDAYS_SHOWN = 6;

const RATE_FIELD: Record<RateType, keyof Omit<VehicleRates, 'vehicleType'>> = {
  STANDARD: 'standard',
  NIGHT: 'night',
  HOLIDAY: 'holiday'
};

/** Tarifa vigente (RF-27). Solo lectura: la configuración llega en el Sprint 5. */
@Component({
  selector: 'app-tarifas',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './tarifas.component.html',
  styleUrls: ['./tarifas.component.css']
})
export class TarifasComponent implements OnInit {
  readonly rateTypes: RateType[] = ['STANDARD', 'NIGHT', 'HOLIDAY'];
  readonly rateTypeLabels = RATE_TYPE_LABELS;
  readonly vehicleLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly formatCop = formatCop;

  tariff: TariffResponse | null = null;
  loading = true;
  error = '';

  constructor(private billingService: BillingService, private destroyRef: DestroyRef) {}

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

  get holidays(): { date: string; name: string }[] {
    return this.tariff?.upcomingHolidays.slice(0, HOLIDAYS_SHOWN) ?? [];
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
