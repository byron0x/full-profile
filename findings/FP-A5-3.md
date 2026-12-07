# Closing a resized desktop profile shrinks the passport away from its trigger

Kind: bug
Severity: low
Rule: SPEC.md M10 and N9 (shrink back to the visible trigger)
Target: FP-5
Test: tests/attack/FP-5/FP-A5-3.test.mjs

Open Ada’s full profile in the local `/site/` gallery with a 1440 by 800 desktop viewport and normal motion.
Wait for the entrance to finish. Resize to 800 by 800 and close the dialog. Watch the passport move off the left
edge instead of back to Ada. Both viewports use the desktop layout.

In Chromium, the trigger centre after resizing was (135.1, 194.0). At the final shrink keyframe the passport centre
was (-6.0, 137.8). Opening and closing at 800 by 800 without resizing put its centre at (135.0, 193.8).

N9 permits caching the box at open, but resizing changes the resting box. A transform based on the old box no
longer produces the M10 landing on the current trigger. The stand-in regression checks the endpoint after the
entrance has finished; it does not measure a partly animated passport.
