import { apiGet } from '@/shared/api/api-client';
import { type Health, HealthSchema } from './health.contract';

export function getHealth(): Promise<Health> {
  return apiGet('/health', HealthSchema);
}
