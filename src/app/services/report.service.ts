import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { REPORTS_ENDPOINTS } from '../constants/api.constants';
import { ExportFormat, IncomeReport, OccupancyReport, ReportKind, VehiclesReport } from '../models/report.model';

/**
 * Reportes del administrador (RF-48 a RF-50) y su exportación a PDF y Excel (RF-51, RF-52). `from` y `to` son días `YYYY-MM-DD`, los dos incluidos.
 * 400 si el período está al revés, empieza en el futuro o dura más de 366 días.
 */
@Injectable({ providedIn: 'root' })
export class ReportService {
  constructor(private http: HttpClient) {}

  /** RF-48: dinero recibido por día, tipo de vehículo y forma de pago. */
  income(from: string, to: string): Observable<IncomeReport> {
    return this.http.get<IncomeReport>(REPORTS_ENDPOINTS.income, { params: this.period(from, to) });
  }

  /** RF-49: vehículos atendidos por día y tipo, con el detalle. */
  vehicles(from: string, to: string): Observable<VehiclesReport> {
    return this.http.get<VehiclesReport>(REPORTS_ENDPOINTS.vehicles, { params: this.period(from, to) });
  }

  /** RF-50: ocupación por hora, día de la semana y día; horas pico y días de mayor afluencia. */
  occupancy(from: string, to: string): Observable<OccupancyReport> {
    return this.http.get<OccupancyReport>(REPORTS_ENDPOINTS.occupancy, { params: this.period(from, to) });
  }

  /**
   * RF-51, RF-52: el reporte como archivo PDF o Excel. La respuesta completa trae el nombre del archivo
   * en `Content-Disposition`. Los errores también llegan como Blob (ver `blobErrorMessage`).
   */
  export(kind: ReportKind, from: string, to: string, format: ExportFormat): Observable<HttpResponse<Blob>> {
    return this.http.get(REPORTS_ENDPOINTS.export(kind), {
      params: this.period(from, to).set('format', format),
      responseType: 'blob',
      observe: 'response'
    });
  }

  private period(from: string, to: string): HttpParams {
    return new HttpParams().set('from', from).set('to', to);
  }
}
