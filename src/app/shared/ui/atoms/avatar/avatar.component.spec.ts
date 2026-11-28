import { TestBed } from '@angular/core/testing';
import { AvatarComponent } from './avatar.component';

describe('Profile photo avatar', () => {
  it('renders HTTPS photos, falls back on failure and tries a newly selected photo', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name','Ana Pérez');
    fixture.componentRef.setInput('tone','https://lh3.googleusercontent.com/a/photo');
    fixture.detectChanges();
    const photo = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(photo.src).toBe('https://lh3.googleusercontent.com/a/photo');
    expect(photo.referrerPolicy).toBe('no-referrer');
    photo.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent.trim()).toBe('AP');
    fixture.componentRef.setInput('tone','https://lh3.googleusercontent.com/a/other');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')?.src).toContain('/a/other');
  });
  it('uses initials for presets and never renders unsafe image URLs', () => {
    const fixture = TestBed.createComponent(AvatarComponent);
    fixture.componentRef.setInput('name','Ana Pérez');
    for (const tone of ['peach','http://example.test/photo','javascript:alert(1)','data:image/svg+xml,x','https://u:p@example.test/photo']) {
      fixture.componentRef.setInput('tone',tone);
      fixture.detectChanges();
      expect(fixture.nativeElement.querySelector('img')).toBeNull();
      expect(fixture.nativeElement.textContent.trim()).toBe('AP');
    }
  });
});
