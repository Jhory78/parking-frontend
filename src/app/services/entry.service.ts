import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { ENTRIES_ENDPOINTS } from '../constants/api.constants';
import { ReasonRequest } from '../models/billing.model';
import {
  EntryHistoryFilters,
  EntryHistoryResponse,
  EntryResponse,
  PlateRecognitionResponse,
  RegisterEntryRequest,
  RegisterExitRequest,
  VehicleStatusResponse
} from '../models/entry.model';

/** Ingresos y salidas por placa (Sprint 3). Disponible para OPERATOR y ADMIN. */
@Injectable({ providedIn: 'root' })
export class EntryService {
  constructor(private http: HttpClient) {}

  /**
   * RF-01, RF-02: propone la placa de una foto JPEG o PNG (máx. 5 MB). No registra nada.
   * Responde 422 si no se pudo leer: hay que pasar al ingreso manual (RF-03).
   */
  recognize(image: Blob, fileName = 'placa.jpg'): Observable<PlateRecognitionResponse> {
    const form = new FormData();
    form.append('image', image, fileName);
    // Sin Content-Type: el navegador lo pone con el boundary del multipart
    return this.http.post<PlateRecognitionResponse>(ENTRIES_ENDPOINTS.recognize, form);
  }

  /** RF-03..11: registra el ingreso, automático o confirmado por el operario, y asigna la plaza. */
  registerEntry(request: RegisterEntryRequest): Observable<EntryResponse> {
    return this.http.post<EntryResponse>(ENTRIES_ENDPOINTS.entries, request);
  }

  /**
   * RF-56: cierra el ingreso activo de la placa, libera su plaza y abre la barrera de salida. Responde 409 si
   * debe algo: la estadía o el tiempo adicional si pasaron más de 15 minutos desde el pago.
   */
  registerExit(plate: string): Observable<EntryResponse> {
    const body: RegisterExitRequest = { plate };
    return this.http.post<EntryResponse>(ENTRIES_ENDPOINTS.exit, body);
  }

  /** RF-23, RF-24, RF-56: la cámara de salida lee la placa y registra la salida. 409 si debe algo. */
  registerExitByCamera(image: Blob, fileName = 'placa.jpg'): Observable<EntryResponse> {
    const form = new FormData();
    form.append('image', image, fileName);
    return this.http.post<EntryResponse>(ENTRIES_ENDPOINTS.exitCamera, form);
  }

  /**
   * Cancela un ingreso registrado por error (p. ej. placa mal leída): sin cobro y con la plaza libre.
   * Un operario solo puede hacerlo en los primeros 15 minutos; un administrador, siempre.
   */
  cancelEntry(entryId: number, reason: string): Observable<EntryResponse> {
    const body: ReasonRequest = { reason };
    return this.http.post<EntryResponse>(ENTRIES_ENDPOINTS.cancel(entryId), body);
  }

  /** RF-10: vehículos dentro, del ingreso más reciente al más antiguo. */
  findActive(): Observable<EntryResponse[]> {
    return this.http.get<EntryResponse[]>(ENTRIES_ENDPOINTS.active);
  }

  /** RF-47: dónde está ahora el vehículo y desde cuándo. 404 si la placa no tiene registros. */
  getVehicleStatus(plate: string): Observable<VehicleStatusResponse> {
    return this.http.get<VehicleStatusResponse>(ENTRIES_ENDPOINTS.vehicleStatus(plate));
  }

  /** RF-10, RF-46: historial de ingresos, incluidos los ya cerrados. Los filtros se combinan. */
  findHistory({ plate, vehicleType, status, from, to, page, size }: EntryHistoryFilters): Observable<EntryHistoryResponse> {
    let params = new HttpParams().set('page', page).set('size', size);
    if (plate) params = params.set('plate', plate);
    if (vehicleType) params = params.set('vehicleType', vehicleType);
    if (status) params = params.set('status', status);
    if (from) params = params.set('from', from);
    if (to) params = params.set('to', to);
    return this.http.get<EntryHistoryResponse>(ENTRIES_ENDPOINTS.entries, { params });
  }
}
