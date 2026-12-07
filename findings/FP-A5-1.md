Kind: bug
Severity: medium
Rule: SPEC.md N12 requires destroy() to remove the dialog, restore overflow, and remove listeners and timers.
Target: FP-5
Test: tests/attack/FP-5/FP-A5-1.test.mjs

If the page tears down the mount inside its optional `ask(member)` callback, opening continues after destruction.
The callback returns the supported value `null`. By that point the opening timer has been cleared and the mount has
been marked destroyed, but the dialog has yet to be created. The rest of the open handler shows a modal, locks body
scrolling, installs five listeners, and requests the profile. A second destroy returns immediately and leaves the
dialog on the page.

The test uses the public stand-in page and a local member fixture. It checks teardown during the documented ask
callback, before any profile load has begun.
