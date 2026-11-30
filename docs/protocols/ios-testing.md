# Physical iPhone protocol

1. In Telegram for iOS, open the public HTTPS test link in Telegram's embedded browser. Verify the scenario and mode shown. Wait for the initial layout to settle. For the gallery, images below the viewport may continue to load on demand.
2. Enter device model, iOS version, browser or app version and engine if known. Record the test URL and orientation. Use the same thresholds in paired runs. Close device settings and optionally collapse live diagnostics before recording.
3. Start a screen recording where possible. Keep private chats, account details, and unrelated notifications out of the capture. Start the on-page recorder. Scroll into the scenario by swiping so the test contains actual gestures. Treat the initial approach as warm-up.
4. Within the scenario, scroll downward continuously for several gestures. Reverse and scroll upward. Observe whether the native Telegram toolbar appears. Reverse again and watch the toolbar and content relative to one another. Repeat at least three times away from document ends.
5. Use roughly the same gesture length, pace, and screen area for each repetition. Avoid screen edges, pinch zoom and content taps during this pass. Human swipes vary. For a separate gallery interaction pass, use the same category and item loading sequence and record the intentional interactions.
6. Note any perceived jump, toolbar visibility and approximate timing in the video. Return to the recorder and stop. The return scroll is part of the trace. Mark it as teardown in your notes. Export JSON and CSV before reloading or switching modes.
7. Repeat in standalone Safari and Chrome on the same iPhone. Repeat for the mitigation and effects-disabled modes. Start with the static baseline, then run each isolated scenario. Use separate sessions for each condition.
8. Record the outcome as **Reproduced**, **Not reproduced**, **Inconclusive**, or **Unable to test**. Write whether the toolbar moved and why any run was inconclusive. Share only reviewed exports and screen recordings. Use the [results template](../results/README.md).

Use a physical iPhone for native toolbar results. Safari and Chrome on iOS can use WebKit and still behave differently as containers. Record the actual browser version and engine where known. A signal in the trace is a cue to inspect the video. A missed event or inconclusive run cannot establish a fix.
