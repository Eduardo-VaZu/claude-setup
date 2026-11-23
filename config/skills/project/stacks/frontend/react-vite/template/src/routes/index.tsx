import { createFileRoute } from '@tanstack/react-router';
import { Home } from '@/components/Home';

// Routing only: which component answers which path.
export const Route = createFileRoute('/')({ component: Home });
