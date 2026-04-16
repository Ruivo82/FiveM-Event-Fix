# ne_eventfix

Simple fix to reduce `MaxListenersExceededWarning` warnings in the FiveM Node runtime.

## What It Does

- Sets `process.setMaxListeners(30)`.
- Sets `EventEmitter.defaultMaxListeners = 30`.
- Deduplicates repeated listeners on the same `EventEmitter` (prevents growth caused by duplicate registrations).
- Intercepts `MaxListenersExceededWarning` warnings and tries to identify the source resource.
- Can automatically restart a resource after repeated warnings (configurable threshold).

## Requirements

- FXServer with support for JavaScript server-side scripts.

## Installation

1. Place the `ne_eventfix` folder inside `resources/[standalone]/`.
2. Add this to `server.cfg`:

```cfg
ensure ne_eventfix
```

3. Restart the server.

## Current Configuration (server.js)

- `maxListeners`: `30`
- `dedupeDuplicateListeners`: `true`
- `autoRestartOnRepeatedWarnings`: `true`
- `restartThreshold`: `3`
- `restartCooldownMs`: `600000` (10 minutes)

## Notes

- This version applies active mitigation (dedupe + auto-restart), useful for leaks caused by duplicate listeners.
- Complex logical leaks still require direct fixes in the problematic resource code.

## License

MIT. See `LICENSE`.
