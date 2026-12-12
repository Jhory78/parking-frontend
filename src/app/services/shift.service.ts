import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { SHIFTS_ENDPOINTS } from '../constants/api.constants';
import { ExportFormat } from '../models/report.model';
import { CloseShiftRequest, ShiftClosurePage, ShiftClosureResponse, ShiftSummary } from '../models/shift.model';

/**
 * Cierre de turno (RF-53). No hay que abrir un turno: el activo va desde el cierre anterior (o el primer
 * movimiento) hasta ahora.
 */
@Injectable({ providedIn: 'root' })
export class ShiftService {
  constructor(private http: HttpClient) {}

  /** El turno activo del usuario, hasta ahora: lo que se cerraría. */
  current(): Observable<ShiftSummary> {
    return this.http.get<ShiftSummary>(SHIFTS_ENDPOINTS.current);
  }

  /** 409 si el turno no tiene movimientos. */
  close(request: CloseShiftRequest): Observable<ShiftClosureResponse> {
    return this.http.post<ShiftClosureResponse>(SHIFTS_ENDPOINTS.close, request);
  }

  /** Un ADMIN ve todos (o los de `operatorId`); un operario, los suyos. Del más reciente al más antiguo. */
  closures(page: number, size: number, operatorId?: number): Observable<ShiftClosurePage> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (operatorId != null) params = params.set('operatorId', operatorId);
    return this.http.get<ShiftClosurePage>(SHIFTS_ENDPOINTS.closures, { params });
  }

  closure(closureId: number): Observable<ShiftClosureResponse> {
    return this.http.get<ShiftClosureResponse>(SHIFTS_ENDPOINTS.closure(closureId));
  }

  /** El cierre en PDF o Excel, para entregarlo. Los errores llegan como Blob (ver `blobErrorMessage`). */
  export(closureId: number, format: ExportFormat): Observable<HttpResponse<Blob>> {
    return this.http.get(SHIFTS_ENDPOINTS.export(closureId), {
      params: new HttpParams().set('format', format),
      responseType: 'blob',
      observe: 'response'
    });
  }
}
