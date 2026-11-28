import { TestBed, fakeAsync, tick, flushMicrotasks } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { Subject } from 'rxjs';
import { signal } from '@angular/core';
import { RealtimeService } from '../../../core/realtime/realtime.service';
import { PEER_FACTORY, WebRtcPeerConnectionsService } from './peer-connections.service';

describe('WebRTC recovery', () => {
  let service: WebRtcPeerConnectionsService, events: Subject<any>, peers: any[];
  beforeEach(() => {
    events = new Subject();
    peers = [];
    TestBed.configureTestingModule({ providers: [
      WebRtcPeerConnectionsService, provideHttpClient(), provideHttpClientTesting(),
      { provide: RealtimeService, useValue: { events$: events, snapshot: signal(null), request: () => Promise.resolve({}) } },
      { provide: PEER_FACTORY, useValue: () => {
        const handlers: Record<string, Function> = {};
        const peer = { on: (name: string, fn: Function) => { handlers[name] = fn; },
          destroy: () => handlers['close']?.(), signal: () => {}, handlers };
        peers.push(peer);
        return peer;
      } },
    ] });
    service = TestBed.inject(WebRtcPeerConnectionsService);
  });
  function join() {
    service.join('room', null);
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
});
