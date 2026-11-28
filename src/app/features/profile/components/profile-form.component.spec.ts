import { TestBed } from '@angular/core/testing';
import { ProfileFormComponent } from './profile-form.component';

describe('Google photo in profile editing', () => {
  const google = 'https://lh3.googleusercontent.com/a/photo';
  const profile = { uid:'u',email:'ana@example.test',nombres:'Ana',apellidos:'Pérez',username:'ana',avatar:'mint',createdAt:'now' };
  function form(avatar = 'mint', photo: string | null = google) {
    const fixture = TestBed.createComponent(ProfileFormComponent);
    fixture.componentRef.setInput('profile',{...profile,avatar});
    fixture.componentRef.setInput('googlePhotoUrl',photo);
    fixture.detectChanges();
    return fixture;
  }
  const radios = (fixture: any) => Array.from(fixture.nativeElement.querySelectorAll('input[type=radio]')) as HTMLInputElement[];
  it('offers Google even after saving a preset, preserves the saved selection and emits the URL only on save', () => {
    const fixture = form();
    const saved = jasmine.createSpy();
    fixture.componentInstance.save.subscribe(saved);
    expect(radios(fixture).find(r=>r.checked)?.value).toBe('mint');
    const photo = radios(fixture).find(r=>r.value===google)!;
    expect(photo.closest('label')?.textContent).toContain('Foto de Google');
    photo.checked = true;
    photo.dispatchEvent(new Event('change',{bubbles:true}));
    fixture.detectChanges();
    expect(saved).not.toHaveBeenCalled();
    fixture.nativeElement.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
    expect(saved).toHaveBeenCalledOnceWith(jasmine.objectContaining({avatar:google}));
  });
  it('does not duplicate the saved Google photo and keeps a different saved photo available', () => {
    const fixture = form(google);
    expect(radios(fixture).filter(r=>r.value===google).length).toBe(1);
    expect(radios(fixture).find(r=>r.checked)?.value).toBe(google);
    fixture.destroy();
    const other = 'https://example.test/saved-photo';
    const second = form(other);
    expect(radios(second).find(r=>r.value===other)?.checked).toBeTrue();
    expect(radios(second).find(r=>r.value===google)).toBeTruthy();
  });
  it('cancels photo changes without saving and ignores missing/unsafe photo URLs', () => {
    const fixture = form();
    const saved = jasmine.createSpy(), cancelled = jasmine.createSpy();
    fixture.componentInstance.save.subscribe(saved);
    fixture.componentInstance.cancelled.subscribe(cancelled);
    const photo = radios(fixture).find(r=>r.value===google)!;
    photo.dispatchEvent(new Event('change',{bubbles:true}));
    fixture.nativeElement.querySelector('button[type=button]').click();
    expect(cancelled).toHaveBeenCalledTimes(1);
    expect(saved).not.toHaveBeenCalled();
    fixture.destroy();
    const fallback = form('mint','javascript:alert(1)');
    expect(radios(fallback).length).toBe(5);
    expect(radios(fallback).find(r=>r.checked)?.value).toBe('mint');
  });
});
