import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { BarChartComponent, ChartBar } from '../../../component/bar-chart/bar-chart.component';
import { IncomeReport } from '../../../models/report.model';
import { PAYMENT_METHOD_LABELS } from '../../../models/billing.model';
import { VEHICLE_TYPE_LABELS, VehicleType } from '../../../models/parking.model';
import { formatCop } from '../../../utils/money.utils';
import { formatDay, formatShortDay } from '../../../utils/date.utils';

/** RF-48: ingresos económicos por día, tipo de vehículo y forma de pago. */
@Component({
  selector: 'app-income-report',
  standalone: true,
  imports: [CommonModule, BarChartComponent],
  templateUrl: './income-report.component.html'
})
export class IncomeReportComponent {
  @Input({ required: true }) report!: IncomeReport;

  readonly typeLabels = VEHICLE_TYPE_LABELS;
  readonly methodLabels = PAYMENT_METHOD_LABELS;
  readonly vehicleTypes: VehicleType[] = ['CAR', 'MOTORCYCLE'];
  readonly formatCop = formatCop;
  readonly formatDay = formatDay;

  get dailyBars(): ChartBar[] {
    return this.report.days.map(day => ({
      label: formatShortDay(day.date),
      value: day.amount,
      tooltip: `${formatDay(day.date)}: ${formatCop(day.amount)} · ${day.payments} ${day.payments === 1 ? 'pago' : 'pagos'}`
    }));
  }

  amountOf(byType: { vehicleType: VehicleType; amount: number }[], type: VehicleType): number {
    return byType.find(item => item.vehicleType === type)?.amount ?? 0;
  }

  share(amount: number): string {
    const total = this.report.total.amount;
    return total ? `${Math.round((amount * 1000) / total) / 10}%` : '0%';
  }
}
