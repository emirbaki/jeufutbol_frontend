import { onError } from '@apollo/client/link/error';

/**
 * The GraphQL server answers an expired or invalid token with HTTP 200 and the
 * code UNAUTHENTICATED, so the HTTP interceptor does not see it.
 * A wrong password gives the same code, but then the browser has no token.
 */
export function sessionExpiryLink(hasToken: () => boolean, onExpired: () => void) {
  return onError(({ graphQLErrors, operation }) => {
    if (operation.operationName === 'Login') return;
    if (graphQLErrors?.some((e) => e.extensions?.['code'] === 'UNAUTHENTICATED') && hasToken()) {
      onExpired();
    }
  });
}
