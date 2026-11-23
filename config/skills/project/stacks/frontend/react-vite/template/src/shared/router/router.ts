import { createRouter } from '@tanstack/react-router';
import { routeTree } from '@/routeTree.gen';

export const router = createRouter({ routeTree });

// Registers the router's types, so Link and useNavigate know every route.
declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
