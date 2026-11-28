import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CurrentUser } from '../../../core/auth/store/current-user.store';
import { TextInputComponent } from '../../../shared/ui/atoms/text-input/text-input.component';
import { FormFieldComponent } from '../../../shared/ui/molecules/form-field/form-field.component';
import { SettingsStore } from '../../settings/store/settings.store';
import { provideSettings } from '../../settings/settings.providers';

/** Organismo de cambio verificado de correo; las contraseñas solo van al SDK de Firebase. */
@Component({
  selector: 'app-profile-email', standalone: true,
  imports: [ReactiveFormsModule, TextInputComponent, FormFieldComponent],
  providers: [...provideSettings(), SettingsStore],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="surface-card p-6 sm:p-7" aria-labelledby="profile-email-title">
      <h2 id="profile-email-title" class="text-lg font-medium">Cambiar correo</h2>
      <p class="mt-2 text-sm text-muted">El correo actual se conserva hasta verificar el nuevo. Después, vuelve a iniciar sesión para actualizar tus datos.</p>
      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-4 space-y-4" aria-label="Cambiar correo">
        <app-form-field label="Nuevo correo" forId="profile-new-email">
          <app-text-input inputId="profile-new-email" type="email" formControlName="newEmail" autocomplete="email" [required]="true" />
        </app-form-field>
        @if (user.provider() === 'password') {
          <app-form-field label="Contraseña actual" forId="profile-current-password">
            <app-text-input inputId="profile-current-password" type="password" formControlName="currentPassword" autocomplete="current-password" [required]="true" />
          </app-form-field>
        }
        @if (store.error()) { <p role="alert" class="text-sm text-danger">{{ store.error() }}</p> }
        @if (store.verificationSentTo()) {
          <p role="status" class="text-sm">Revisa {{ store.verificationSentTo() }} y confirma el enlace. Todavía no se ha cambiado tu correo.</p>
        }
        <button class="btn-primary h-10" type="submit" [disabled]="store.pending() || form.invalid">
          {{ store.pending() ? 'Enviando…' : 'Verificar nuevo correo' }}
        </button>
      </form>
    </section>
  `,
})
export class ProfileEmailComponent {
  protected readonly user = inject(CurrentUser);
  protected readonly store = inject(SettingsStore);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    newEmail: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    currentPassword: ['', this.user.provider() === 'password' ? Validators.required : []],
  });
  protected async submit(): Promise<void> {
    if (this.form.invalid || this.store.pending()) return;
    const request = this.form.getRawValue();
    if (await this.store.changeEmail(request)) this.form.controls.currentPassword.reset();
  }
}
