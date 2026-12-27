import { NgZone } from '@angular/core';
import { of, throwError } from 'rxjs';
import { CredentialsService } from './credentials.service';

describe('CredentialsService connectPlatform', () => {
  const zone = { run: (work: () => void) => work() } as NgZone;

  it('fails with a clear text when the browser blocks the window', async () => {
    spyOn(window, 'open').and.returnValue(null);
    const http = { post: jasmine.createSpy('post') };
    const service = new CredentialsService(http as never, zone);
    await expectAsync(service.connectPlatform('x', 'X')).toBeRejectedWithError(/blocked the window/);
    expect(http.post).not.toHaveBeenCalled();
  });

  it('opens the window before the request, then loads the platform page', async () => {
    const popup = { closed: true, location: { href: '' }, close: () => undefined };
    const open = spyOn(window, 'open').and.returnValue(popup as never);
    const http = { post: jasmine.createSpy('post').and.returnValue(of({ authUrl: 'https://x.test/auth' })) };
    await new CredentialsService(http as never, zone).connectPlatform('x', 'X', 'w1');
    expect(open).toHaveBeenCalledBefore(http.post);
    expect(popup.location.href).toBe('https://x.test/auth');
  });

  it('closes the window when the request fails', async () => {
    const popup = { closed: false, location: { href: '' }, close: jasmine.createSpy('close') };
    spyOn(window, 'open').and.returnValue(popup as never);
    const http = { post: () => throwError(() => new Error('down')) };
    await expectAsync(new CredentialsService(http as never, zone).connectPlatform('x', 'X')).toBeRejectedWithError('down');
    expect(popup.close).toHaveBeenCalled();
  });
});
