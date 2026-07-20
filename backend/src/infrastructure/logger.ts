/**
 * Unified structured logger — wraps console with consistent JSON output.
 *
 * Replaces ad-hoc `console.log(JSON.stringify({...}))` patterns across
 * the codebase.  In production this can be swapped for `pino` or any
 * other transport without touching call-sites.
 */

type LogLevel = 'debug' | 'info' | 'warn' | 'error';

interface LogFields {
  [key: string]: unknown;
}

function emit(level: LogLevel, msg: string, fields?: LogFields): void {
  const record = {
    level,
    msg,
    timestamp: new Date().toISOString(),
    ...fields,
  };
  const line = JSON.stringify(record);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

export const logger = {
  debug(msg: string, fields?: LogFields) { emit('debug', msg, fields); },
  info(msg: string, fields?: LogFields) { emit('info', msg, fields); },
  warn(msg: string, fields?: LogFields) { emit('warn', msg, fields); },
  error(msg: string, fields?: LogFields) { emit('error', msg, fields); },
};
