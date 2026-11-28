import { Observable, switchMap } from 'rxjs';
import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { IdentityProvider } from '../../../core/auth/services/identity-provider';
import { runtimeConfig } from '../../../core/config/runtime-config';

/** Cambio de correo (US-04): exige la contraseña actual para reautenticar. */
export interface ChangeEmailRequest {
  newEmail: string;
  currentPassword: string;
}

/** Operaciones de Configuración (sin estado). Ver `SettingsStore`. */
export abstract class SettingsService {
  abstract readonly isDemo: boolean;
  /** Inicia el cambio de correo; el nuevo correo queda pendiente hasta verificarlo. */
  abstract changeEmail(request: ChangeEmailRequest): Observable<void>;
}

/** Comprueba colisión en API; reautentica y verifica el nuevo correo mediante Firebase SDK. */
@Injectable()
export class HttpSettingsService extends SettingsService {
  readonly isDemo = false;
  private readonly http = inject(HttpClient);
  private readonly identity = inject(IdentityProvider);
  changeEmail(request: ChangeEmailRequest): Observable<void> {
    return this.http.post<void>(`${runtimeConfig.apiUrl}/me/email/check`, { email: request.newEmail.trim().toLowerCase() }).pipe(
      switchMap(() => this.identity.changeEmail(request.newEmail, request.currentPassword))
    );
  }
}
