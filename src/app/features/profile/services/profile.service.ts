import { Observable, of, map, timeout } from 'rxjs';
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpContext } from '@angular/common/http';
import { runtimeConfig } from '../../../core/config/runtime-config';
import { fromProfileResponse, toProfileRequest } from '../../../core/auth/services/profile.mapper';
import { UserProfile, ProfileResponse } from '../../../core/auth/models/auth.models';
import { SKIP_AUTH_RECOVERY } from '../../../core/auth/interceptors/auth-context';

import { apiRoutes } from '../../../core/config/api-routes';
import { AcademicInfo, UpdateProfileRequest, UpdateProfileResult } from '../models/profile.models';

/** Administración del perfil de un usuario ya registrado (sin estado). Ver `ProfileStore`. */
export abstract class ProfileService {
  abstract readonly isDemo: boolean;
  getProfile(): Observable<UserProfile | null> { return of(null); }
  abstract getAcademicInfo(): Observable<AcademicInfo>;
  abstract update(request: UpdateProfileRequest): Observable<UpdateProfileResult>;
  /** US-05: borra la cuenta; el cliente cierra sesión después de la confirmación del backend. */
  abstract deleteAccount(): Observable<void>;
}

/** Adaptador US-04/05; el correo se sincroniza desde Firebase, nunca desde el formulario. */
@Injectable()
export class HttpProfileService extends ProfileService {
  readonly isDemo = false;
  private readonly http = inject(HttpClient);
  private readonly url = `${runtimeConfig.apiUrl}${apiRoutes.me}`;
  override getProfile(): Observable<UserProfile> {
    return this.http.post<ProfileResponse>(`${this.url}/email/sync`, {}).pipe(timeout(15000), map(fromProfileResponse));
  }

  getAcademicInfo(): Observable<AcademicInfo> {
    return of({ career: null, university: null });
  }
  update(request: UpdateProfileRequest): Observable<UpdateProfileResult> {
    return this.http.patch<ProfileResponse>(this.url, toProfileRequest(request)).pipe(
      timeout(15000), map((profile) => ({ profile: fromProfileResponse(profile), academic: { career: null, university: null } }))
    );
  }
  deleteAccount(): Observable<void> {
    return this.http.delete<unknown>(this.url, { context: new HttpContext().set(SKIP_AUTH_RECOVERY, true) })
      .pipe(timeout(15000), map(() => undefined));
  }
}
