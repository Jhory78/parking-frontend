import { environment } from '../../environments/environment';

export const API_BASE = environment.apiUrl;

export const AUTH_ENDPOINTS = {
  login:  `${API_BASE}/auth/login`,
  me:     `${API_BASE}/auth/me`,
  logout: `${API_BASE}/auth/logout`,
};

export const USERS_ENDPOINT = `${API_BASE}/users`;

export const SPACES_ENDPOINTS = {
  spaces:       `${API_BASE}/spaces`,
  availability: `${API_BASE}/spaces/availability`,
  occupancy:    `${API_BASE}/spaces/occupancy`,
  stream:       `${API_BASE}/spaces/stream`,
};

export const ENTRIES_ENDPOINTS = {
  entries:   `${API_BASE}/entries`,
  recognize: `${API_BASE}/entries/recognize`,
  exit:      `${API_BASE}/entries/exit`,
  exitCamera: `${API_BASE}/entries/exit/camera`,
  active:    `${API_BASE}/entries/active`,
  cancel:    (entryId: number) => `${API_BASE}/entries/${entryId}/cancel`,
  vehicleStatus: (plate: string) => `${API_BASE}/entries/vehicle-status/${encodeURIComponent(plate)}`,
};

export const BILLING_ENDPOINTS = {
  rates:    `${API_BASE}/rates`,
  vehicleRates:  (vehicleType: string) => `${API_BASE}/rates/${vehicleType}`,
  nightRange:    `${API_BASE}/rates/night-range`,
  minimumCharge: `${API_BASE}/rates/minimum-charge`,
  holidays:      `${API_BASE}/rates/holidays`,
  holiday:       (date: string) => `${API_BASE}/rates/holidays/${date}`,
  payments: `${API_BASE}/payments`,
  payment:  (paymentId: number) => `${API_BASE}/payments/${paymentId}`,
  receipt:  (paymentId: number) => `${API_BASE}/payments/${paymentId}/receipt`,
  voidPayment: (paymentId: number) => `${API_BASE}/payments/${paymentId}/void`,
};

/** Reportes (RF-48 a RF-50). Solo ADMIN. */
export const REPORTS_ENDPOINTS = {
  income:    `${API_BASE}/reports/income`,
  vehicles:  `${API_BASE}/reports/vehicles`,
  occupancy: `${API_BASE}/reports/occupancy`,
  /** RF-51, RF-52: `kind` es income, vehicles u occupancy. */
  export:    (kind: string) => `${API_BASE}/reports/${kind}/export`,
};

/** Cierre de turno (RF-53). Cada usuario cierra el suyo; un ADMIN ve todos los cierres. */
export const SHIFTS_ENDPOINTS = {
  current:  `${API_BASE}/shifts/current`,
  close:    `${API_BASE}/shifts/current/close`,
  closures: `${API_BASE}/shifts/closures`,
  closure:  (closureId: number) => `${API_BASE}/shifts/closures/${closureId}`,
  export:   (closureId: number) => `${API_BASE}/shifts/closures/${closureId}/export`,
};
