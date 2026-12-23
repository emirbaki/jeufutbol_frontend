import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  {
    path: '',
    renderMode: RenderMode.Server, // Landing page
  },
  {
    path: 'privacy-policy',
    renderMode: RenderMode.Server, // Privacy policy page
  },
  {
    path: 'terms-of-service',
    renderMode: RenderMode.Server, // Terms of service page
  },
  {
    path: 'about',
    renderMode: RenderMode.Server, // About page
  },
  {
    path: 'integrations',
    renderMode: RenderMode.Server, // Integrations page
  },
  {
    path: 'slot101',
    renderMode: RenderMode.Server, // Public page of the game
  },
  {
    path: 'auth/**',
    renderMode: RenderMode.Server, // Auth pages (login, register, etc.)
  },
  {
    path: '**',
    renderMode: RenderMode.Client, // All other routes use CSR (authenticated pages)
  },
];
