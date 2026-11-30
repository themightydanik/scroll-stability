# Hypotheses and next steps

- **Observed:** On one iPhone, a complex page reportedly jumped when reversing scroll direction in Telegram while its native toolbar moved. Standalone Safari and Chrome reportedly behaved normally on that device.
- **Measured:** R1 can capture scroll, geometry and frame timing. Physical-device measurements are pending.
- **Hypothesized:** A layout-height change could alter sticky travel or document height. Compare sticky control and mitigation and inspect document-height signals near reversals.
- **Hypothesized:** Fixed layers could lag relative to content during toolbar motion. Compare the fixed scenario with baseline and review the video alongside visual viewport offsets.
- **Hypothesized:** JS animation or Canvas reinitialization could contribute to the jump or frame gaps. Compare parallax control, effects disabled and mitigation.
- **Hypothesized:** Scroll anchoring or intentional document-height changes could mimic a jump. Use the gallery interaction events to identify controlled changes and compare them with toolbar-only runs.
- **Locally mitigated:** Stable scene geometry and fewer height-only recalculations reportedly improved the original site on one device. R1 implements those principles as an experiment.
- **Confirmed upstream:** No accepted native change has been established.

Run a multi-device matrix first. If the video shows movement absent from JS geometry, compare a controlled native WKWebView with the same URL and synchronize page measurements with recording and native viewport or rendering diagnostics. Inspect Telegram or WebKit source only after repeated evidence narrows the question. R1 alone cannot attribute cause to a browser engine or container, establish population-wide effectiveness, or prove a compositor mechanism.
