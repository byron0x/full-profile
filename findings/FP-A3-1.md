# The flame overlaps the end of a five-digit streak

Kind: quality
Severity: low
Rule: SPEC.md D7 and D15
Target: FP-3

## Steps

1. Open the local `/site/` gallery in desktop Chromium. Set the viewport to 1200 by 900 CSS pixels and 100% zoom.
   Open the full profile of `@a_very_long_name_020` and let its numbers finish counting. Scroll to the number chips.
2. To exercise the largest displayed number explicitly required by D15, use the Elements inspector to change the
   text of `.fp-stat[data-key="streak"] .fp-num` to `99,999`. Leave the live chip, lit flame and styles intact.
3. The flame covers the final digit. A text range around `99,999` and the flame’s SVG box overlap by 10.0 CSS pixels
   horizontally and 20 vertically. This is visible with reduced motion as well.
4. Resize to 1199 pixels. The chip gets its wider track and the flame clears the text. At 1280 and 1440 pixels,
   the five-in-a-row layout still overlaps the text by 5.2 pixels. The demo’s ordinary shorter streak fits.
