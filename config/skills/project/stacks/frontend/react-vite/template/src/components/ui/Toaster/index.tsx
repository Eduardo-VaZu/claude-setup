import { Toaster as Sonner } from 'sonner';

// The only toast container. Components never call toast(): the query client and the hooks do.
export function Toaster() {
  return <Sonner richColors closeButton position="top-right" />;
}
