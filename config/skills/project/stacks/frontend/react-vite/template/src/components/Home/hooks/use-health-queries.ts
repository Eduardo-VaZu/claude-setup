import { useQuery } from '@tanstack/react-query';
import { getHealth } from '../apis/health.api';
import { healthKeys } from './health.keys';

export function useHealthQuery() {
  return useQuery({ queryKey: healthKeys.all, queryFn: getHealth });
}
