import { environment } from '../../../environments/environment.development';

const NAME = 'login_handoff';
const MAIN_DOMAIN = 'jeufutbol.com.tr';
const LOCAL_HASH = `#${NAME}=`;

const attributes = (maxAge: number) =>
  `Domain=.${MAIN_DOMAIN}; Path=/auth/login; Max-Age=${maxAge}; SameSite=Strict; Secure`;

/** On a development machine only. A browser does not share a cookie between localhost subdomains. */
const isLocal = () => !environment.production && window.location.hostname.endsWith('localhost');

/**
 * Gives the token to the login page of a tenant subdomain, which has its own
 * localStorage. A cookie carries it for one minute. The token never goes into
 * the URL: a URL goes to logs and to the history, and a link from another
 * person could then sign the user in to the account of that person.
 * Returns the text to add to the URL, which is empty in production.
 */
export function handOffToken(token: string): string {
  if (isLocal()) return LOCAL_HASH + token;
  document.cookie = `${NAME}=${token}; ${attributes(60)}`;
  return '';
}

/** Reads the token once. Null when there is none. */
export function takeHandedOffToken(): string | null {
  if (isLocal()) {
    const { hash } = window.location;
    return hash.startsWith(LOCAL_HASH) ? hash.slice(LOCAL_HASH.length) || null : null;
  }
  const pair = document.cookie.split('; ').find((c) => c.startsWith(`${NAME}=`));
  if (!pair) return null;
  document.cookie = `${NAME}=; ${attributes(0)}`;
  return pair.slice(NAME.length + 1) || null;
}
