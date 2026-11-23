import type { LogLevel } from '@nestjs/common';

const ORDER: readonly LogLevel[] = ['fatal', 'error', 'warn', 'log', 'debug', 'verbose'];

// Nest takes the list of enabled levels: a threshold enables itself and everything more severe.
export function logLevelsFrom(threshold: LogLevel): LogLevel[] {
  return ORDER.slice(0, ORDER.indexOf(threshold) + 1);
}
