import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BarChartComponent, ChartBar } from '../../../component/bar-chart/bar-chart.component';
import { DAY_OF_WEEK_LABELS, OccupancyReport } from '../../../models/report.model';
import { formatDay, formatHour } from '../../../utils/date.utils';

/** RF-50: ocupación por hora, día de la semana y día; horas pico y días de mayor afluencia. */
@Component({
  selector: 'app-occupancy-report',
  standalone: true,
  imports: [CommonModule, BarChartComponent],
  templateUrl: './occupancy-report.component.html'
})
export class OccupancyReportComponent {
  @Input({ required: true }) report!: OccupancyReport;

  readonly weekdayLabels = DAY_OF_WEEK_LABELS;
  readonly formatDay = formatDay;
  readonly formatHour = formatHour;
  readonly formatPercent = (value: number) => `${value}%`;
  readonly formatAverage = (value: number) => String(value);

  get hourlyBars(): ChartBar[] {
    return this.report.byHour.map(hour => ({
      label: String(hour.hour),
      value: hour.averageOccupancy,
      tooltip: `${formatHour(hour.hour)} a ${formatHour((hour.hour + 1) % 24)}: ${hour.averageOccupancy}% ocupado`
        + ` (${hour.averageVehicles} vehículos en promedio) · ${hour.entries} ${hour.entries === 1 ? 'llegada' : 'llegadas'}`
    }));
  }

  get weekdayBars(): ChartBar[] {
    return this.report.byWeekday.map(day => ({
      label: this.weekdayLabels[day.dayOfWeek].slice(0, 3),
      value: day.averageEntries,
      tooltip: `${this.weekdayLabels[day.dayOfWeek]}: ${day.averageEntries} llegadas por día`
        + ` (${day.entries} en ${day.days} ${day.days === 1 ? 'día' : 'días'}) · ${day.averageOccupancy}% ocupado`
    }));
  }

  get peakHoursText(): string {
    return this.report.peakHours.map(hour => formatHour(hour)).join(', ') || '—';
  }

  entriesOn(date: string): number {
    return this.report.days.find(day => day.date === date)?.entries ?? 0;
  }
}
