import { TestBed } from '@angular/core/testing';

import { Participant } from '../models/study-room.models';
import { ParticipantGridComponent } from './participant-grid.component';
import { participantView } from '../services/study-room.service';

const people = (n: number): Participant[] =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, label: `P${i}`, fullName: `Persona ${i}`, initials: `P${i}`, tone: 'peach', isSelf: i === 0, micOn: true, camOn: true }));

describe('ParticipantGridComponent', () => {
  const render = (n: number, compact: boolean, max = 4) => {
    const f = TestBed.createComponent(ParticipantGridComponent);
    f.componentRef.setInput('participants', people(n));
    f.componentRef.setInput('compact', compact);
    f.componentRef.setInput('maxVisible', max);
    f.detectChanges();
    return f.nativeElement as HTMLElement;
  };

  it('shows everyone when they fit', () => {
    const el = render(4, true);
    expect(el.querySelectorAll('li').length).toBe(4);
    expect(el.textContent).not.toContain('+');
  });

  it('with more than 4 shows 3 people plus a "+N" tile (like Meet)', () => {
    const el = render(18, true);
    expect(el.querySelectorAll('li').length).toBe(4);
    const last = el.querySelectorAll('li')[3];
    expect(last.textContent).toContain('+15');
    expect(last.getAttribute('aria-label')).toBe('15 participantes más');
  });
  it('preserves and displays each participant profile photo instead of the generic initials', () => {
    const photo = 'https://example.test/student-photo.jpg';
    const participant = participantView({ connectionId:'remote',uid:'student',displayName:'Ana Pérez',avatar:photo,
      micOn:false,camOn:false,screenSharing:false }, 'self');
    expect(participant.avatar).toBe(photo);
    const fixture = TestBed.createComponent(ParticipantGridComponent);
    fixture.componentRef.setInput('participants',[participant]);
    fixture.detectChanges();
    const img = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(img.src).toBe(photo);
    expect(img.referrerPolicy).toBe('no-referrer');
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('AP');
  });
  it('supports presets and hides the avatar when a camera stream is visible', () => {
    const participant = participantView({connectionId:'self',uid:'student',displayName:'Ana Pérez',avatar:'avatar-2',
      micOn:true,camOn:true,screenSharing:false},'self');
    expect(participant.avatar).toBe('mint');
    const fixture = TestBed.createComponent(ParticipantGridComponent);
    fixture.componentRef.setInput('participants',[participant]);
    fixture.componentRef.setInput('localStream',new MediaStream());
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-avatar')).toBeNull();
    fixture.componentRef.setInput('participants',[{...participant,camOn:false}]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-avatar')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('app-avatar span').classList).toContain('bg-tile-mint');
  });
});
