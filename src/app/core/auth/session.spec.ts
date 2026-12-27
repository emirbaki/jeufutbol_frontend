import { ApolloClient, ApolloLink, gql, InMemoryCache, Observable } from '@apollo/client/core';
import { AuthService } from './auth.service';
import { handOffToken, takeHandedOffToken } from './login-handoff';
import { sessionExpiryLink } from './session-expiry.link';

describe('sessionExpiryLink', () => {
  const run = async (query: string, code: string, hasToken: boolean) => {
    const expired = jasmine.createSpy('expired');
    const server = new ApolloLink(
      () => new Observable((o) => {
        o.next({ errors: [{ message: 'no', extensions: { code } } as never] });
        o.complete();
      }),
    );
    const client = new ApolloClient({
      link: sessionExpiryLink(() => hasToken, expired).concat(server),
      cache: new InMemoryCache(),
    });
    await client.query({ query: gql(query) }).catch(() => undefined);
    return expired.calls.count();
  };

  it('ends the session for an expired token', async () => {
    expect(await run('query Me { me }', 'UNAUTHENTICATED', true)).toBe(1);
  });

  it('ignores other errors, a wrong password, and a visitor without a token', async () => {
    expect(await run('query Me { me }', 'FORBIDDEN', true)).toBe(0);
    expect(await run('query Login { login }', 'UNAUTHENTICATED', true)).toBe(0);
    expect(await run('query Me { me }', 'UNAUTHENTICATED', false)).toBe(0);
  });
});

describe('login handoff', () => {
  it('gives no token without a handoff', () => {
    expect(takeHandedOffToken()).toBeNull();
  });

  it('reads the token on a development machine from the hash', () => {
    const before = window.location.href;
    history.replaceState(null, '', handOffToken('a.b.c'));
    expect(window.location.search).not.toContain('a.b.c');
    expect(takeHandedOffToken()).toBe('a.b.c');
    history.replaceState(null, '', before);
  });
});

describe('AuthService cache', () => {
  it('clears the cached data at login and at logout', () => {
    const clearStore = jasmine.createSpy('clearStore').and.resolveTo([]);
    const router = { navigate: jasmine.createSpy('navigate') };
    const service = new AuthService({ client: { clearStore } } as never, router as never, 'browser');
    service.saveToken('t');
    expect(service.isAuthenticated()).toBeTrue();
    expect(clearStore).toHaveBeenCalledTimes(1);
    service.logout();
    expect(service.isAuthenticated()).toBeFalse();
    expect(clearStore).toHaveBeenCalledTimes(2);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
