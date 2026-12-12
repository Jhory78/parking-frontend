import { HttpErrorResponse, HttpResponse } from '@angular/common/http';
import { apiErrorMessage } from './api-error.utils';

/** Nombre del archivo en `Content-Disposition: attachment; filename="..."`, o `fallback`. */
export function fileNameOf(response: HttpResponse<Blob>, fallback: string): string {
  const header = response.headers.get('Content-Disposition') ?? '';
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(header);
  return match ? decodeURIComponent(match[1]) : fallback;
}

/** Descarga un archivo recibido como Blob. */
export function saveBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Después de que el navegador empezó la descarga
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Con `responseType: 'blob'` el ApiError también llega como Blob: se lee antes de tomar el mensaje. */
export async function blobErrorMessage(error: unknown, fallback: string): Promise<string> {
  if (error instanceof HttpErrorResponse && error.error instanceof Blob) {
    try {
      const body = JSON.parse(await error.error.text());
      return body?.message ?? fallback;
    } catch {
      return fallback;
    }
  }
  return apiErrorMessage(error, fallback);
}
