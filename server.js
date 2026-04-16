// ne_eventfix
// Mitigador de leaks de EventEmitter em runtime Node do FiveM.
// Nota: leaks reais ideais ainda devem ser corrigidos no recurso de origem.

const { EventEmitter } = require('events');

const RESOURCE_NAME = 'ne_eventfix';
const CONFIG = {
  maxListeners: 30,
  dedupeDuplicateListeners: true,
  autoRestartOnRepeatedWarnings: true,
  restartThreshold: 3,
  restartCooldownMs: 10 * 60 * 1000
};

const warningCountByResource = new Map();
const restartCooldownUntil = new Map();

function log(message) {
  console.log(`^2[${RESOURCE_NAME}]^7 ${message}`);
}

function warn(message) {
  console.log(`^3[${RESOURCE_NAME}]^7 ${message}`);
}

function isSameListener(a, b) {
  if (a === b) return true;
  if (a && typeof a === 'function' && a.listener === b) return true;
  if (b && typeof b === 'function' && b.listener === a) return true;
  return false;
}

function hasListener(emitter, eventName, listener) {
  const raw = typeof emitter.rawListeners === 'function'
    ? emitter.rawListeners(eventName)
    : emitter.listeners(eventName);

  for (let i = 0; i < raw.length; i++) {
    if (isSameListener(raw[i], listener)) return true;
  }

  return false;
}

function patchAddListener(methodName) {
  const original = EventEmitter.prototype[methodName];
  if (typeof original !== 'function') return;

  EventEmitter.prototype[methodName] = function patched(eventName, listener) {
    if (
      CONFIG.dedupeDuplicateListeners &&
      typeof listener === 'function' &&
      hasListener(this, eventName, listener)
    ) {
      return this;
    }

    return original.call(this, eventName, listener);
  };
}

function extractResourceFromStack(stackText) {
  if (!stackText || typeof stackText !== 'string') return null;

  const patterns = [
    /resources[\\/]\[[^\\/]+][\\/](?<res>[^\\/]+)[\\/]/i,
    /resources[\\/](?<res>[^\\/]+)[\\/]/i
  ];

  for (let i = 0; i < patterns.length; i++) {
    const match = stackText.match(patterns[i]);
    if (match && match.groups && match.groups.res) {
      return match.groups.res;
    }
  }

  return null;
}

function maybeRestartResource(resourceName) {
  if (!CONFIG.autoRestartOnRepeatedWarnings || !resourceName) return;
  if (typeof ExecuteCommand !== 'function') return;

  const now = Date.now();
  const cooldownUntil = restartCooldownUntil.get(resourceName) || 0;
  if (now < cooldownUntil) return;

  const total = warningCountByResource.get(resourceName) || 0;
  if (total < CONFIG.restartThreshold) return;

  restartCooldownUntil.set(resourceName, now + CONFIG.restartCooldownMs);
  warningCountByResource.set(resourceName, 0);

  warn(`Recurso "${resourceName}" excedeu warnings. A reiniciar automaticamente.`);
  ExecuteCommand(`restart ${resourceName}`);
}

function bootstrap() {
  try {
    if (typeof process === 'undefined') return;

    process.setMaxListeners(CONFIG.maxListeners);
    EventEmitter.defaultMaxListeners = CONFIG.maxListeners;

    patchAddListener('addListener');
    patchAddListener('on');
    patchAddListener('once');
    patchAddListener('prependListener');
    patchAddListener('prependOnceListener');

    log(`Event listener limit definido para ${CONFIG.maxListeners}.`);
    log(`Deduplicação de listeners: ${CONFIG.dedupeDuplicateListeners ? 'ativa' : 'inativa'}.`);
  } catch (err) {
    warn(`Falha no bootstrap: ${err?.message || err}`);
  }
}

setImmediate(bootstrap);

if (typeof process !== 'undefined' && typeof process.on === 'function') {
  process.on('warning', (warningObj) => {
    if (!warningObj || warningObj.name !== 'MaxListenersExceededWarning') return;

    const stack = warningObj.stack || '';
    const resourceName = extractResourceFromStack(stack) || 'desconhecido';
    const current = warningCountByResource.get(resourceName) || 0;
    const next = current + 1;
    warningCountByResource.set(resourceName, next);

    warn(`Warning capturado (${resourceName}) [${next}/${CONFIG.restartThreshold}]: ${warningObj.message}`);
    maybeRestartResource(resourceName);
  });
}
