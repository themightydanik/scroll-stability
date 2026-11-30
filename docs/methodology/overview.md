# Methodology

The experimental unit is one recording on one device, browser build, orientation, scenario and mode. Repeat each condition and alternate mode order where practical. Use the same thresholds across comparisons and separate toolbar-only runs from gallery interactions or rotation. Log whether the toolbar actually moved. JS cannot operate or reliably identify native toolbar transitions.

| Scenario | Isolated stimulus | Control question |
| --- | --- | --- |
| Baseline | Static sections in document flow | Can the visible jump occur without advanced effects? |
| Sticky story | Six sticky scenes with window-height geometry and scroll-driven copy | Do scene dimensions or sticky positioning coincide with the jump? |
| Fixed overlays | Fixed header and decorative marker with ordinary flow content | Does fixed-position content drift relative to the page or viewport? |
| Parallax | Sequential, non-sticky stages with CSS transforms and a Canvas frame loop | Does active rendering change what is observed? |
| Dynamic gallery | Locally generated lazy images with reserved dimensions, user filters and incremental loads | Do intended document-height changes resemble the observed movement? |

## Comparison conditions

- **Unmodified** uses normal scrolling and features for each scenario. Sticky and parallax size their scenes from the current window height on resize. Sticky remeasures its travel and parallax resizes Canvas backing buffers.
- **Site-side mitigation** holds sticky and parallax scene heights through height-only and visual-viewport-only changes. It updates on layout-width changes or portrait/landscape changes. Sticky geometry and Canvas buffers refresh with new dimensions. An in-flow controls resize updates absolute scene positions so the measured scroll progress stays aligned. Baseline, fixed overlays and gallery use the same behavior as unmodified because they contain no window-height-dependent JS scene geometry.
- **Effects disabled** preserves layout, sticky and fixed positioning, and gallery interactions. It omits sticky copy transforms/opacity and the parallax transforms/Canvas loop. Scene heights still follow the window so the comparison isolates the JavaScript visual effects from the mitigation.

## Measurement and export

Times are milliseconds since recording began, using `performance.now()`. Frame measurements use CSS pixels plus visual viewport scale. The recorder snapshots document and visual viewport geometry once per animation frame. Window and visual viewport events are separate timestamped records. Visibility and orientation changes are recorded. Frame intervals restart across visibility changes. There is no touch-position instrumentation or programmatic scroll control.

Direction uses signed changes in document `scrollY`, with a default 0.5 px deadband. Reversal compares the last two non-still directions. Defaults flag an absolute scroll delta of at least 100 px per sample, a frame interval of at least 50 ms and an accumulated geometry change of at least 1 CSS px since the corresponding prior reported geometry. A scale change of 0.01 also counts as a visual change. Viewport classification prioritizes layout width, layout height and then visual-only changes. Visual offsets and page top are sampled independently. The anomaly count sums large deltas, long frames, document-height changes and viewport changes. All except the scale threshold can be configured before recording and are saved with the run. A normal fast swipe, viewport animation, overscroll, gallery action or delayed frame may produce these signals.

The in-flow diagnostics update at most four times per second during recording and can be collapsed before the run. The recorder stops at 72,000 samples and retains up to 144,000 discrete events. The summary reports capped samples and dropped events. Charts run after capture and display the current session in memory. Reloading discards it. Multi-session comparison and import are follow-up work.

JSON schema v1 separates `samples`, `events` and `summary`; unsupported visual viewport fields are null. CSV is UTF-8 with quoted cells, a header and `session`, `sample` and `event` rows ordered by time. It repeats session metadata per row and leaves unavailable values blank. Formula-like text gets a literal apostrophe in CSV. Both exports are initiated by the tester and generated on the device.

JS can miss compositor-only jumps and cannot assign causality to the toolbar, WebKit, browser container or page. Recording itself introduces some measurement overhead. Use screen video and, in later work, native diagnostics to substantiate visible effects. Desktop mobile emulation and the iOS simulator cannot validate a physical iPhone's native toolbar.
