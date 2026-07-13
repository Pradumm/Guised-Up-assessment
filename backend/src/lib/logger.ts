import pino from 'pino';
import { env, isProd, isTest } from '../config/env.js';

/**
 * Structured logging via pino. Pretty in dev, JSON in prod (machine-parseable),
 * silent in test to keep test output clean.
 */
export const logger = pino({
  level: isTest ? 'silent' : isProd ? 'info' : 'debug',
  base: { env: env.NODE_ENV },
  transport: isProd
    ? undefined
    : { target: 'pino-pretty', options: { colorize: true, translateTime: 'SYS:HH:MM:ss' } },
});
