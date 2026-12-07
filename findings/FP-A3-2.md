# The Close icon stays unturned when a pointer-opened dialog focuses it

Kind: quality
Severity: low
Rule: SPEC.md M6 (Close icon turns on focus)
Target: FP-3

## Steps

1. Open the local `/site/` gallery in desktop Chromium with normal motion and a 1200 by 900 CSS-pixel viewport.
2. Reveal Ada’s passport. Click Full profile with the mouse and keep the pointer at the opener, away from Close.
3. Wait at least 900 milliseconds for the opening animation to finish. Close has keyboard focus, but the icon
   stays in its resting orientation. In the inspector the button matches `:focus` and the SVG’s transform is `none`.
4. Press and release Shift while keeping the pointer in place. Close remains the active element. When keyboard
   focus indication appears, the same icon turns through 90 degrees and its matrix becomes `(0, 1, -1, 0, 0, 0)`.

M6 calls for the turn on focus. The focus gained on pointer opening only turns the icon after the input modality
changes. The separate keyboard-only outline required by D11 is visible at the expected time.
