# ScrollStability

**Open research into scroll and viewport instability in iOS WebViews and embedded browsers.**

> **Status: Investigation / unverified generalization.** We have a reported, device-specific observation and a working site-level mitigation. We have **not** yet established that Telegram has a native browser defect, that WebKit is the root cause, or that a universal fix exists.

## Research question

Can native browser toolbar appearance/disappearance during a change in scrolling direction cause visible content jumps in complex web pages embedded in iOS browsers? If so, what triggers them, how can we measure them reliably, and which mitigations fix which failure modes without introducing regressions?

### Case Study 01 — Telegram for iOS

Observed in a complex, scroll-driven birthday site on one iPhone:

- Continuous scrolling in one direction felt stable.
- Changing direction coincided with Telegram's native toolbar animating in/out; the page appeared to jump during the transition.
- The same page was reported to behave normally in Safari and Chrome on iOS.
- A site-side mitigation with stable scroll-scene geometry and fewer height-only resize recalculations stopped the observed jumps on that device.

These are **initial observations**, not verified multi-device measurements. In particular, a site-side workaround does not prove which software component is at fault.

## What this repository aims to deliver

1. **Minimal reproducible cases** — independent tests for viewport geometry, sticky/fixed layouts, parallax, animations and dynamic image galleries.
2. **Instrumentation** — scroll position, visual viewport, window/document dimensions, timestamped change events and locally exportable logs.
3. **Comparison** — baseline vs web mitigation vs disabled effects, tested in Safari, Chrome iOS, Telegram iOS and, where possible, a standalone WKWebView harness.
4. **Evidence** — reproducible protocols, annotated recordings, device/version matrix, and results including failures and inconclusive runs.
5. **Fix exploration** — a site-level workaround first; a *separately validated* native Telegram/WebKit contribution only if the evidence warrants it.

## Planned research tracks

| Track | Question | Stage |
| --- | --- | --- |
| R1: Reproduction harness | Which minimal case triggers the issue? | Harness · [Issue #1](https://github.com/themightydanik/scroll-stability/issues/1) |
| R2: Multi-device validation | Is the behavior consistent across iOS/Telegram versions? | Not started |
| R3: Native diagnosis | Does the same issue occur in a controlled WKWebView? | Not started |
| R4: Fix and regressions | Can a native fix be validated without adverse side effects? | Not started |
| R5: Public case study | What can we responsibly conclude and share? | Not started |

## Testing principles

- State **observed**, **reproduced**, **hypothesized**, **fixed locally**, and **confirmed upstream** separately.
- Never describe a site-level mitigation as a native Telegram patch.
- Compare browser versions, devices, scene variants and directions using the same protocol.
- Record the environment and both positive and negative results.
- Use synthetic/demo content, not private photographs, private sites, sensitive URLs or personal messages.
- Collect no analytics by default. Diagnostic logs remain on-device and are exported only by explicit user action.
- Browser JavaScript may miss compositor-only visual jumps; screen recordings and native diagnostics are important.
- All iOS browsers may share WebKit, yet different containers and UI behavior can still produce different results.

## Run the harness

Use Node.js 22.12+ or a newer supported LTS release.

```sh
npm ci
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
```

Choose **Baseline control**, **Sticky storytelling**, **Fixed overlays**, **Parallax and Canvas** or **Dynamic gallery**, then choose **Unmodified**, **Site-side mitigation** or **Effects disabled**. Apply to load a shareable URL, for example `/?scenario=sticky-story&mode=mitigation`. Record, stop and open **Session charts** or export JSON and CSV. Diagnostics stay in browser memory until you explicitly export them. No analytics or backend are used.

The scenario registry mounts one isolated scene. The recorder samples the browser independently of scene code, with discrete gallery actions supplied through a callback. Export and chart rendering consume the same versioned session. The charts show the current session's scroll and viewport height over time with reversal and anomaly markers.

Read the [methodology](docs/methodology/overview.md), follow the [physical iPhone protocol](docs/protocols/ios-testing.md), and use the [results template](docs/results/README.md). The [hypotheses](docs/research/hypotheses.md) identify what each condition can test and where native follow-up is needed.

## Deploy to Netlify

Import the repository in Netlify and choose the branch to deploy. For the milestone PR, enable Deploy Previews and allow public access to its preview. The checked-in `netlify.toml` uses Node 22, `npm run build` and publishes `dist`. Alternatively build locally with `npm ci && npm run build` and upload the resulting `dist` directory using Netlify's manual deploy flow. Use the HTTPS deployment URL and append the scenario and mode query parameters. Open that URL inside Telegram, Safari and Chrome on a physical iPhone.

The harness targets current iOS browsers and desktop Chromium. Visual viewport instrumentation is optional at runtime. Native toolbar changes and visual-only compositor jumps may be missing from JS traces. Record the screen and verify exports on the target browser, since embedded browsers can handle downloads differently.

## Project status / contributing

Research is in its early stage. Concrete reports, reproducible test cases and measured results are welcome. Please include iPhone/iPad model, iOS version, Telegram/browser version, the exact test URL and mode, a clear sequence of gestures, expected/actual behavior, and a screen recording when possible.

Avoid disclosing private messages, photos or account data in reports.

## Affiliation

Independent community research. Not affiliated with, endorsed by, or sponsored by Telegram or Apple.

## License

A license will be selected after reviewing any incorporated third-party code. Until then, no reuse permission is implied beyond what applicable law permits.
