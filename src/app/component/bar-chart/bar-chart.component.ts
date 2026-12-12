import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

/** Una columna de la gráfica. `tooltip` es lo que se lee al pasar el mouse o con el teclado. */
export interface ChartBar {
  label: string;
  value: number;
  tooltip: string;
}

/** Etiquetas del eje X que caben sin encimarse; con más columnas se muestra una de cada tantas. */
const MAX_X_LABELS = 12;

/**
 * Gráfica de columnas de una sola serie (reportes RF-48 a RF-50). Sin leyenda: hay una sola serie y el título
 * dice qué mide. Solo se rotula el valor más alto; el resto se ve al pasar el mouse o en la tabla del reporte.
 */
@Component({
  selector: 'app-bar-chart',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bar-chart.component.html',
  styleUrls: ['./bar-chart.component.css']
})
export class BarChartComponent {
  @Input({ required: true }) title = '';
  @Input({ required: true }) bars: ChartBar[] = [];
  /** Formato del valor más alto, que se rotula sobre su columna. */
  @Input() formatValue: (value: number) => string = value => String(value);

  active: number | null = null;

  get max(): number {
    return Math.max(0, ...this.bars.map(bar => bar.value));
  }

  /** Índice de la primera columna con el valor más alto; -1 si todo es cero. */
  get maxIndex(): number {
    const max = this.max;
    return max > 0 ? this.bars.findIndex(bar => bar.value === max) : -1;
  }

  heightOf(bar: ChartBar): number {
    const max = this.max;
    return max > 0 ? (bar.value / max) * 100 : 0;
  }

  showLabel(index: number): boolean {
    const step = Math.ceil(this.bars.length / MAX_X_LABELS);
    return index % step === 0;
  }

  get summary(): string {
    if (this.maxIndex < 0) {
      return `${this.title}: sin datos en el período`;
    }
    const top = this.bars[this.maxIndex];
    return `${this.title}. Máximo: ${top.label}, ${this.formatValue(top.value)}`;
  }
}
