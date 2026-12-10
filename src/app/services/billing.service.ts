import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BILLING_ENDPOINTS } from '../constants/api.constants';
import { PaymentResponse, RegisterPaymentRequest, TariffResponse } from '../models/billing.model';

/** Tarifas y cobro (Sprint 4). Disponible para OPERATOR y ADMIN. */
@Injectable({ providedIn: 'root' })
export class BillingService {
  constructor(private http: HttpClient) {}

  /** RF-27: tarifa vigente, la que aplica ahora y los próximos festivos. */
  getTariff(): Observable<TariffResponse> {
    return this.http.get<TariffResponse>(BILLING_ENDPOINTS.rates);
  }

  /**
   * RF-30: registra el pago del cobro calculado en la salida.
   * 409 si el vehículo sigue dentro, si ya se pagó o si el ingreso no tiene cobro.
   */
  registerPayment(request: RegisterPaymentRequest): Observable<PaymentResponse> {
    return this.http.post<PaymentResponse>(BILLING_ENDPOINTS.payments, request);
  }
}
