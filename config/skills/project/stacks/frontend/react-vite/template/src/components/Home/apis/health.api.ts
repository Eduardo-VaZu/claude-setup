import { apiGet } from '@/shared/api';
import { type Health, HealthSchema } from './health.contract';

export function getHealth(): Promise<Health> {
  return apiGet('/health', HealthSchema);
}
