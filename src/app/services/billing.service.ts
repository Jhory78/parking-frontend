import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BILLING_ENDPOINTS } from '../constants/api.constants';
import {
  PaymentResponse,
  ReasonRequest,
  ReceiptResponse,
  RegisterPaymentRequest,
  TariffResponse
} from '../models/billing.model';

/** Tarifas, cobro y pagos. Disponible para OPERATOR y ADMIN, salvo anular un pago (solo ADMIN). */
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

  /** Un pago, anulado o no. */
  getPayment(paymentId: number): Observable<PaymentResponse> {
    return this.http.get<PaymentResponse>(BILLING_ENDPOINTS.payment(paymentId));
  }

  /** RF-31: comprobante de pago. */
  getReceipt(paymentId: number): Observable<ReceiptResponse> {
    return this.http.get<ReceiptResponse>(BILLING_ENDPOINTS.receipt(paymentId));
  }

  /**
   * RF-32: anula un pago (solo ADMIN). El ingreso vuelve a quedar pendiente y se puede cobrar otra vez.
   * 409 si ya estaba anulado.
   */
  voidPayment(paymentId: number, reason: string): Observable<PaymentResponse> {
    const body: ReasonRequest = { reason };
    return this.http.post<PaymentResponse>(BILLING_ENDPOINTS.voidPayment(paymentId), body);
  }
}
