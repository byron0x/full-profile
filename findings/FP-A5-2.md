# Destroying two profiles in opening order leaves the page unable to scroll

Kind: bug
Severity: medium
Rule: SPEC.md N4 locks scrolling while a profile is open. N9 and N12 restore the page's original overflow on teardown.
Target: FP-5
Test: tests/attack/FP-5/FP-A5-2.test.mjs

Start with a scrollable page whose body has an inline overflow of `auto`. Open Ada's profile using one controller and Mira's using a second controller on the same document. Both opens succeed. Destroy Ada's controller first. Mira's dialog stays visible, but the body returns to `auto`. Destroy Mira's controller and both dialogs are gone, yet the body now has `overflow: hidden`. The page remains locked to ordinary scrolling.

Each controller saves the overflow it sees on opening. Mira's controller sees Ada's temporary `hidden` and later restores it as the final value. The stock gallery uses a single controller. This case applies to an integration with two controllers sharing a document. The regression test also permits a controller to decline a second open while a profile is active, as N3 describes.
