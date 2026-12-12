import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription } from 'rxjs';
import { ReportService } from '../../services/report.service';
import {
  ExportFormat,
  IncomeReport,
  MAX_REPORT_DAYS,
  OccupancyReport,
  ReportKind,
  VehiclesReport
} from '../../models/report.model';
import { apiErrorMessage } from '../../utils/api-error.utils';
import { parseLocalDate, toIsoDate } from '../../utils/date.utils';
import { blobErrorMessage, fileNameOf, saveBlob } from '../../utils/download.utils';
import { IncomeReportComponent } from './income-report/income-report.component';
import { VehiclesReportComponent } from './vehicles-report/vehicles-report.component';
import { OccupancyReportComponent } from './occupancy-report/occupancy-report.component';

interface Tab {
  kind: ReportKind;
  label: string;
  icon: string;
}

type Preset = 'today' | 'last7' | 'month' | 'lastMonth';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Reportes del administrador (RF-48 a RF-50): ingresos, vehículos atendidos y ocupación de un período,
 * con descarga en PDF (RF-51) y Excel (RF-52).
 */
@Component({
  selector: 'app-reportes',
  standalone: true,
  imports: [CommonModule, FormsModule, IncomeReportComponent, VehiclesReportComponent, OccupancyReportComponent],
  templateUrl: './reportes.component.html',
  styleUrls: ['./reportes.component.css']
})
export class ReportesComponent implements OnInit {
  readonly tabs: Tab[] = [
    { kind: 'income', label: 'Ingresos', icon: 'payments' },
    { kind: 'vehicles', label: 'Vehículos atendidos', icon: 'directions_car' },
    { kind: 'occupancy', label: 'Ocupación', icon: 'bar_chart' }
  ];
  readonly presets: { id: Preset; label: string }[] = [
    { id: 'today', label: 'Hoy' },
    { id: 'last7', label: 'Últimos 7 días' },
    { id: 'month', label: 'Este mes' },
    { id: 'lastMonth', label: 'Mes anterior' }
  ];

  active: ReportKind = 'income';
  from = '';
  to = '';
  readonly today = toIsoDate(new Date());

  income: IncomeReport | null = null;
  vehicles: VehiclesReport | null = null;
  occupancy: OccupancyReport | null = null;
  /** Período con el que se generaron los reportes que se muestran. */
  generatedFor = '';

  loading = false;
  error = '';
  /** Formato que se está descargando. */
  exporting: ExportFormat | null = null;

  private request?: Subscription;

  constructor(private reportService: ReportService, private destroyRef: DestroyRef) {}

  ngOnInit(): void {
    this.applyPreset('month');
  }

  get periodError(): string {
    if (!this.from || !this.to) return 'Elige la fecha inicial y la final.';
    if (this.from > this.to) return 'La fecha inicial no puede ser posterior a la final.';
    if (this.from > this.today) return 'La fecha inicial no puede ser futura.';
    const days = Math.round((parseLocalDate(this.to).getTime() - parseLocalDate(this.from).getTime()) / DAY_MS) + 1;
    if (days > MAX_REPORT_DAYS) return `El período no puede superar ${MAX_REPORT_DAYS} días.`;
    return '';
  }

  applyPreset(preset: Preset): void {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const ranges: Record<Preset, [Date, Date]> = {
      today: [now, now],
      last7: [new Date(year, month, now.getDate() - 6), now],
      month: [new Date(year, month, 1), now],
      lastMonth: [new Date(year, month - 1, 1), new Date(year, month, 0)]
    };
    const [from, to] = ranges[preset];
    this.from = toIsoDate(from);
    this.to = toIsoDate(to);
    this.generate();
  }

  /** Nuevo período: se descartan los reportes del anterior y se pide el de la pestaña activa. */
  generate(): void {
    if (this.periodError) return;
    this.income = this.vehicles = this.occupancy = null;
    this.generatedFor = `${this.from}|${this.to}`;
    this.load();
  }

  select(kind: ReportKind): void {
    this.active = kind;
    if (!this.current && this.generatedFor) {
      this.load();
    }
  }

  /** RF-51, RF-52: descarga el reporte de la pestaña activa, con el período con que se generó. */
  download(format: ExportFormat): void {
    if (this.exporting || !this.generatedFor) return;
    const [from, to] = this.generatedFor.split('|');
    const kind = this.active;
    this.exporting = format;
    this.error = '';
    this.reportService
      .export(kind, from, to, format)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: response => {
          this.exporting = null;
          if (response.body) {
            saveBlob(response.body, fileNameOf(response, `reporte-${kind}_${from}_${to}.${format}`));
          }
        },
        error: async err => {
          this.exporting = null;
          this.error = await blobErrorMessage(err, 'No se pudo descargar el reporte');
        }
      });
  }

  get current(): IncomeReport | VehiclesReport | OccupancyReport | null {
    return this[this.active];
  }

  private load(): void {
    const [from, to] = this.generatedFor.split('|');
    const kind = this.active;
    const requests: Record<ReportKind, () => Observable<IncomeReport | VehiclesReport | OccupancyReport>> = {
      income: () => this.reportService.income(from, to),
      vehicles: () => this.reportService.vehicles(from, to),
      occupancy: () => this.reportService.occupancy(from, to)
    };

    this.loading = true;
    this.error = '';
    this.request?.unsubscribe();
    this.request = requests[kind]()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: report => {
          if (kind === 'income') this.income = report as IncomeReport;
          if (kind === 'vehicles') this.vehicles = report as VehiclesReport;
          if (kind === 'occupancy') this.occupancy = report as OccupancyReport;
          this.loading = false;
        },
        error: err => {
          this.error = apiErrorMessage(err, 'No se pudo generar el reporte');
          this.loading = false;
        }
      });
  }
}
