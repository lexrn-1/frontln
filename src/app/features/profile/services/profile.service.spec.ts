import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { HttpProfileService } from './profile.service';
import { HttpSettingsService } from '../../settings/services/settings.service';
import { IdentityProvider } from '../../../core/auth/services/identity-provider';
import { of, firstValueFrom } from 'rxjs';

describe('Profile account contracts', () => {
  let http: HttpTestingController, api: HttpProfileService, changeEmail: jasmine.Spy;
  beforeEach(() => {
    changeEmail = jasmine.createSpy().and.returnValue(of(undefined));
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), HttpProfileService, HttpSettingsService,
      { provide: IdentityProvider, useValue: { changeEmail } }] });
    http = TestBed.inject(HttpTestingController); api = TestBed.inject(HttpProfileService);
  });
  afterEach(() => http.verify());
  it('maps the edit to the backend names/avatar and never sends email or academic fields', async () => {
    const result = firstValueFrom(api.update({ nombres:'Ana', apellidos:'Pérez', username:'student', avatar:'mint', career:'', university:'' }));
    const req = http.expectOne((r) => r.url.endsWith('/me'));
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ firstName:'Ana', lastName:'Pérez', username:'student', avatar:'avatar-2' });
    req.flush({ uid:'u',email:'a@example.test',firstName:'Ana',lastName:'Pérez',username:'student',avatar:'avatar-2',status:'COMPLETE',createdAt:'2026-11-28' });
    expect((await result).profile.avatar).toBe('mint');
  });
  it('does not send a password to API or contact Firebase when email conflicts', async () => {
    const result = firstValueFrom(TestBed.inject(HttpSettingsService).changeEmail({ newEmail:'taken@example.test',currentPassword:'secret' })).catch((e) => e);
    const req = http.expectOne((r) => r.url.endsWith('/me/email/check'));
    expect(req.request.body).toEqual({ email:'taken@example.test' });
    req.flush({code:'EMAIL_TAKEN'}, {status:409,statusText:'Conflict'});
    expect((await result).status).toBe(409); expect(changeEmail).not.toHaveBeenCalled();
  });
  it('reauthenticates with Firebase only after the API accepts the email', async () => {
    const result = firstValueFrom(TestBed.inject(HttpSettingsService).changeEmail({newEmail:'new@example.test',currentPassword:'secret'}));
    http.expectOne((r) => r.url.endsWith('/me/email/check')).flush(null);
    await result;
    expect(changeEmail).toHaveBeenCalledOnceWith('new@example.test','secret');
  });
  it('accepts asynchronous deletion without retrying authentication on a deleted user', async () => {
    const result = firstValueFrom(api.deleteAccount());
    const req = http.expectOne((r) => r.url.endsWith('/me'));
    expect(req.request.method).toBe('DELETE');
    req.flush({ status:'DELETION_PENDING' }, {status:202,statusText:'Accepted'});
    await result;
  });
});
