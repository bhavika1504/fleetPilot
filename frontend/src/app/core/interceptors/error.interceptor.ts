import { HttpInterceptorFn, HttpErrorResponse } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';

function getFriendlyMessage(error: HttpErrorResponse): string {
  if (error.error?.message) return error.error.message;
  switch (error.status) {
    case 0:    return 'Network error — please check your connection.';
    case 400:  return 'Bad request — please check the data you submitted.';
    case 401:  return 'Unauthorised — please log in again.';
    case 403:  return 'Forbidden — you do not have permission to perform this action.';
    case 404:  return 'Resource not found.';
    case 408:  return 'Request timed out — please try again.';
    case 409:  return 'Conflict — the resource already exists.';
    case 422:  return 'Validation failed — please check the submitted fields.';
    case 429:  return 'Too many requests — please slow down.';
    case 500:  return 'Server error — please try again later.';
    case 502:  return 'Bad gateway — the server is temporarily unavailable.';
    case 503:  return 'Service unavailable — please try again later.';
    default:   return `Unexpected error (${error.status}) — please try again.`;
  }
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  return next(req).pipe(
    catchError((error: HttpErrorResponse) => {
      const message = getFriendlyMessage(error);
      const enrichedError = Object.assign(error, { friendlyMessage: message });
      console.error(`[HTTP ${error.status}] ${req.method} ${req.url}:`, message);
      return throwError(() => enrichedError);
    })
  );
};
