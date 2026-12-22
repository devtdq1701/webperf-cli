# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Development commands

- `npm ci`, then `npm test` (needs Chrome) or `npm run test:unit` (no browser)
- One test: `node --test --test-name-pattern="median" test/unit.test.js`
- Run from source: `node bin/webperf.js run https://example.com -n 1`
- Release file: `npm pack`. On a version bump also update the file name in `.github/workflows/test.yml` and `README.md`, and the version asserted in `test/cli.test.js`.

## Purpose

`webperf` is a CLI that measures web pages with Lighthouse, compares the metrics with thresholds, and writes reports. It replaces opening Chrome DevTools and copying numbers by hand. Callers are people at a terminal, auto-test tools and custom scripts. End users run Windows; development happens on Linux.

## Distribution

- npm package installed from a file: `npm install -g webperf-cli-<version>.tgz` (built with `npm pack`), not published to the public registry: the name `webperf-cli` there belongs to someone else, and `private: true` guards against publishing.
- The user installs Node themselves (>= 22.19, required by Lighthouse 13). Check the version before importing Lighthouse and print a clear message (`bin/webperf.js` must stay free of static imports).
- npm generates the Windows `webperf.cmd` shim from `bin`; do not write one or bundle `node.exe`.
- PowerShell may block npm's `.ps1` shim: the README must mention Command Prompt or `webperf.cmd`.

## Architecture decisions

- Flow: measure -> one versioned result object (`schemaVersion`) -> judge -> renderers. `report` enters at the result object, so judging and rendering must never need a browser; `cli.js` imports `measure.js` and `doctor.js` lazily for the same reason.
- Call Lighthouse directly, not Lighthouse CI or Playwright. Use the installed Chrome, falling back to Edge.
- Report the median of several runs (default 5); default device is desktop.
- TTFB comes from the `metrics` audit (`timeToFirstByte`), not `server-response-time`. TTI is the hidden `interactive` audit.
- INP only exists in Lighthouse timespan mode, so v1 reports it as not measured, never as passed. TBT is informational and never fails a run.
- Formats: `table` (default), `json`, `md`, `html`, `csv` (appends one row per measurement), `junit`.

## Contracts callers depend on

- stdout carries only report data; progress and errors go to stderr.
- Exit codes: `0` pass, `1` threshold exceeded, `2` measurement or config error.
- Threshold precedence: command line > config file > defaults. `max` decides pass/fail; `good` is only a label.

| Metric | max | good |
|---|---|---|
| FCP | 3 s | 1.8 s |
| LCP | 4 s | 2.5 s |
| SI | 5.8 s | 3.4 s |
| TTI | 5.8 s | 3.4 s |
| TTFB | 600 ms | 200 ms |
| CLS | 0.15 | 0.10 |
| INP | 250 ms | 200 ms |

These come from the requester's table, whose column headers were cropped: treating the last column as `good` is an assumption, and the middle column is unused.

## Out of scope for v1

Notifications (callers wrap the output), login flows, INP, scheduling, dashboard.

## Windows

Development has no Windows machine; the `windows-latest` CI job is the check. It installs the packed `.tgz` and runs it from cmd and Windows PowerShell 5.1. JSON output is ASCII-only and `readJson` accepts UTF-16 because PowerShell 5.1 re-encodes redirected output.
