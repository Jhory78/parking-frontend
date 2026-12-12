import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { BILLING_ENDPOINTS } from '../constants/api.constants';
import {
  PaymentResponse,
  ReasonRequest,
  ReceiptResponse,
  HolidayRequest,
  RegisterPaymentRequest,
  TariffResponse,
  UpdateNightRangeRequest,
  UpdateVehicleRatesRequest
} from '../models/billing.model';
import { VehicleType } from '../models/parking.model';

/**
 * Tarifas, cobro y pagos. Disponible para OPERATOR y ADMIN, salvo configurar la tarifa y anular un pago (solo ADMIN).
 * Los métodos que configuran la tarifa devuelven la tarifa completa ya actualizada.
 */
@Injectable({ providedIn: 'root' })
export class BillingService {
  constructor(private http: HttpClient) {}

  /** RF-27: tarifa vigente, la que aplica ahora y los próximos festivos. */
  getTariff(): Observable<TariffResponse> {
    return this.http.get<TariffResponse>(BILLING_ENDPOINTS.rates);
  }

  /** RF-35, RF-36: valores por hora de un tipo de vehículo (normal, nocturna y festiva). */
  updateVehicleRates(vehicleType: VehicleType, request: UpdateVehicleRatesRequest): Observable<TariffResponse> {
    return this.http.put<TariffResponse>(BILLING_ENDPOINTS.vehicleRates(vehicleType), request);
  }

  /** RF-37: horario nocturno. */
  updateNightRange(request: UpdateNightRangeRequest): Observable<TariffResponse> {
    return this.http.put<TariffResponse>(BILLING_ENDPOINTS.nightRange, request);
  }

  /** RF-39: tarifa mínima. */
  updateMinimumCharge(minimumCharge: number): Observable<TariffResponse> {
    return this.http.put<TariffResponse>(BILLING_ENDPOINTS.minimumCharge, { minimumCharge });
  }

  /** RF-38: agrega un festivo. 409 si la fecha ya es festivo. */
  addHoliday(request: HolidayRequest): Observable<TariffResponse> {
    return this.http.post<TariffResponse>(BILLING_ENDPOINTS.holidays, request);
  }

  /** RF-38: quita un festivo. 404 si la fecha no es festivo. */
  removeHoliday(date: string): Observable<TariffResponse> {
    return this.http.delete<TariffResponse>(BILLING_ENDPOINTS.holiday(date));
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
