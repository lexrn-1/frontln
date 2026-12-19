import { TestBed, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { signal } from '@angular/core';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { PEER_FACTORY, WebRtcPeerConnectionsService } from './peer-connections.service';

describe('WebRTC recovery', () => {
  let service: WebRtcPeerConnectionsService, events: Subject<any>, peers: any[], request: jasmine.Spy;
  beforeEach(() => {
    events = new Subject();
    peers = [];
    request = jasmine.createSpy().and.resolveTo({});
    TestBed.configureTestingModule({ providers: [
      WebRtcPeerConnectionsService, provideHttpClient(), provideHttpClientTesting(),
      { provide: RealtimeService, useValue: { events$: events, snapshot: signal(null), request } },
      { provide: PEER_FACTORY, useValue: (options: any) => {
        const handlers: Record<string, Function> = {};
        const peer: any = { on: (name: string, fn: Function) => { handlers[name] = fn; },
          initialTracks: options.stream.getTracks(), destroyed: false,
          addTrack: jasmine.createSpy(), removeTrack: jasmine.createSpy(), replaceTrack: jasmine.createSpy(),
          destroy: () => { peer.destroyed = true; handlers['close']?.(); }, signal: jasmine.createSpy('signal'), handlers };
        peers.push(peer);
        return peer;
      } },
    ] });
    service = TestBed.inject(WebRtcPeerConnectionsService);
  });
  function join(local: MediaStream | null = null) {
    service.join('room', local);
    TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/rtc/config')).flush({ iceServers: [] });
    flushMicrotasks();
    events.next({ type: 'room.snapshot', roomId: 'room', snapshot: {
      connectionId: 'self', participants: [{ connectionId: 'self' }, { connectionId: 'other' }],
    } });
  }
  it('recreates a failed peer twice and stops rather than looping forever', fakeAsync(() => {
    join();
    peers[0].handlers.error(new Error('ICE failed'));
    expect(service.status()).toBe('connecting');
    tick(1000);
    expect(peers.length).toBe(2);
    // A late close from the previous instance cannot destroy its replacement.
    peers[0].handlers.close();
    peers[1].handlers.error(new Error('ICE failed'));
    tick(2000);
    expect(peers.length).toBe(3);
    peers[2].handlers.error(new Error('ICE failed'));
    tick(10000);
    expect(peers.length).toBe(3);
    expect(service.status()).toBe('unavailable');
    service.leave();
  }));
  it('cancels recovery on leave and participant departure', fakeAsync(() => {
    join();
    peers[0].handlers.error(new Error('ICE failed'));
    events.next({ type: 'participant.left', roomId: 'room', participant: { connectionId: 'other' } });
    tick(3000);
    expect(peers.length).toBe(1);
    service.leave();
  }));
  it('never recreates a peer after leaving while a retry is pending', fakeAsync(() => {
    join();
    peers[0].handlers.error(new Error('ICE failed'));
    service.leave();
    tick(3000);
    expect(peers.length).toBe(1);
    expect(service.status()).toBe('idle');
  }));
  it('can request ICE configuration again after a failed request', fakeAsync(() => {
    service.join('room', null);
    TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/rtc/config'))
      .flush({}, { status: 503, statusText: 'Unavailable' });
    flushMicrotasks();
    expect(service.status()).toBe('unavailable');
    join();
    expect(peers.length).toBe(1);
    service.leave();
  }));
  it('ignores late tracks/signals from a retired peer when rejoining the same remote participant', fakeAsync(() => {
    const audio = new AudioContext();
    const stale = audio.createMediaStreamDestination().stream;
    const current = audio.createMediaStreamDestination().stream;
    try {
      join();
      const retired = peers[0];
      service.leave();
      join(); // the remote connection id is unchanged because that user stayed
      retired.handlers.track(stale.getAudioTracks()[0], stale);
      retired.handlers.stream(stale);
      retired.handlers.signal({ type:'offer',sdp:'stale' });
      expect(service.remoteStreams().size).toBe(0);
      expect(request).not.toHaveBeenCalled();
      peers[1].handlers.track(current.getAudioTracks()[0], current);
      const published = service.remoteStreams().get('other');
      peers[1].handlers.stream(current);
      expect(service.remoteStreams().get('other')).toBe(published);
      expect(published?.getAudioTracks()).toEqual(current.getAudioTracks());
      retired.handlers.stream(stale);
      expect(service.remoteStreams().get('other')).toBe(published);
    } finally {
      service.leave();
      for (const track of [...stale.getTracks(), ...current.getTracks()]) track.stop();
      void audio.close();
    }
  }));
  it('keeps the offer from a participant who stayed when it arrives before the ICE configuration', fakeAsync(() => {
    const realtime = TestBed.inject(RealtimeService) as any;
    const snapshot = { roomId: 'room', connectionId: 'self', participants: [{ connectionId: 'self' }, { connectionId: 'other' }] };
    realtime.snapshot.set(snapshot);
    service.join('room', null);
    // 'other' stayed in the room and initiates as soon as it sees the returning participant.
    const offer = { type: 'offer', sdp: 'from-staying-peer' };
    events.next({ type: 'rtc.signal', roomId: 'room', fromConnectionId: 'other', signal: offer });
    TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/rtc/config')).flush({ iceServers: [] });
    flushMicrotasks();
    expect(peers.length).toBe(1);
    expect(peers[0].signal).toHaveBeenCalledWith(offer);
    service.leave();
  }));
  it('attaches the microphone that stays active before negotiating with a returning participant', fakeAsync(() => {
    const audio = new AudioContext();
    const local = audio.createMediaStreamDestination().stream;
    try {
      join(local);
      const microphone = local.getAudioTracks()[0];
      expect(peers[0].initialTracks).toEqual([microphone]);
      expect(peers[0].addTrack).not.toHaveBeenCalled();
      events.next({ type:'participant.left',roomId:'room',participant:{connectionId:'other'} });
      events.next({ type:'participant.joined',roomId:'room',participant:{connectionId:'returning'} });
      expect(peers[1].initialTracks).toEqual([microphone]);
      expect(microphone.readyState).toBe('live');
      expect(microphone.enabled).toBeTrue();
      expect(peers[1].addTrack).not.toHaveBeenCalled();
    } finally {
      service.leave(); local.getTracks().forEach(track=>track.stop()); void audio.close();
    }
  }));
});
