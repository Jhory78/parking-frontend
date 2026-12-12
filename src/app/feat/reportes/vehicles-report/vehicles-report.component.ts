import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BarChartComponent, ChartBar } from '../../../component/bar-chart/bar-chart.component';
import { VehiclesReport } from '../../../models/report.model';
import { VEHICLE_TYPE_SINGULAR_LABELS } from '../../../models/entry.model';
import { VEHICLE_TYPE_LABELS } from '../../../models/parking.model';
import { formatCop } from '../../../utils/money.utils';
import { formatDay, formatShortDay } from '../../../utils/date.utils';
import { formatPlate } from '../../../utils/plate.utils';
import { formatMinutes } from '../../../utils/time.utils';

/** RF-49: vehículos atendidos por día y tipo, con el detalle de cada uno. */
@Component({
  selector: 'app-vehicles-report',
  standalone: true,
  imports: [CommonModule, BarChartComponent],
  templateUrl: './vehicles-report.component.html'
})
export class VehiclesReportComponent {
  @Input({ required: true }) report!: VehiclesReport;

  readonly typeLabels = VEHICLE_TYPE_LABELS;
  readonly singularLabels = VEHICLE_TYPE_SINGULAR_LABELS;
  readonly formatCop = formatCop;
  readonly formatPlate = formatPlate;
  readonly formatMinutes = formatMinutes;
  readonly formatCount = (value: number) => String(value);

  get dailyBars(): ChartBar[] {
    return this.report.days.map(day => ({
      label: formatShortDay(day.date),
      value: day.entries,
      tooltip: `${formatDay(day.date)}: ${day.entries} ${day.entries === 1 ? 'vehículo' : 'vehículos'}`
        + day.byVehicleType.map(item => ` · ${this.typeLabels[item.vehicleType]}: ${item.entries}`).join('')
    }));
  }
}
