# Ashveil authored coverage

From the checkout root with Node 22 or newer:

```sh
npm ci --prefix coverage-tools --ignore-scripts --no-audit --no-fund
npm --prefix coverage-tools run coverage -- ../artifacts/ashveil-coverage.json
```

Create `artifacts/` before running this command, or omit the output argument to write
`coverage-tools/coverage-report.json`. This is a report, not a percentage gate.

The report covers authored TypeScript for the game entry point, engine and
renderer, plus the shipped HTTP server. It checks that compiling the authored
sources reproduces the shipped JavaScript before measuring. The runner stages
instrumented files afresh in a temporary directory. It combines the shipped
engine tests, regression/minimap/camera tests, one app-entry integration harness
and loopback GET/HEAD server checks. DOM and Canvas stand-ins test logic and
wiring, not visual or browser fidelity. Generated output, tests, tooling and
static assets are not part of the denominator.
