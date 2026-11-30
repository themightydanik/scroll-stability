# Results

There are no physical-device results from this milestone yet. Record each session, including failures to reproduce and unavailable device/browser combinations.

| Run ID | Date | Device / iOS | Browser / build / engine | Orientation | Test URL / mode | Toolbar moved? | Status | Video / JSON / CSV | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| | | | | | | | | | |

- **Reproduced** means a visible jump was observed during the specified test sequence.
- **Not reproduced** means the sequence and relevant toolbar transitions were observed without the reported jump.
- **Inconclusive** covers ambiguous footage, inconsistent trials, missing toolbar movement, or other interruptions.
- **Unable to test** covers missing hardware, blocked access or another unmet prerequisite.

In notes, include number of reversals attempted, thresholds if changed, timestamps, intended gallery interactions, and differences from the protocol. Retain unedited measurements locally. Review all data for privacy before sharing.

## Harness verification

The Chromium smoke test uses scripted scrolling. It checks all 15 scenario-mode URLs, mobile width, sticky resize behavior, gallery interactions, separate finger and scroll reversals, viewport offset charts, stable recorder layout during capture, a deliberately induced controls-height marker, both downloads, and clearing a session. Physical Telegram iOS export behavior is pending. Its generated charts are software verification artifacts.

- [Desktop setup](../screenshots/desktop.png)
- [Mobile-width setup](../screenshots/mobile.png)
- [Mobile-width session charts](../screenshots/mobile-charts.png)

With the production build served by `npm exec -- vite preview --port 4173`, launch a separate headless Chromium on debug port 9333 using a temporary profile, then run:

```sh
chromium --headless --remote-debugging-port=9333 --user-data-dir="$(mktemp -d)"
node tests/browser-smoke.mjs http://localhost:4173 docs/screenshots
```
