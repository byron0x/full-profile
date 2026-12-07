# Opening at the maximum sequence returns a state the flow cannot close

Kind: bug
Severity: low
Rule: SPEC.md B8d, S1, S3, S5 and S6 require a safe integer sequence in each returned state and load.
Target: FP-4
Test: tests/attack/FP-4/FP-A4-1.test.mjs

A valid closed state can carry the maximum safe integer, 9,007,199,254,740,991. Opening Ada's profile from that state returns an opening state and a load with sequence 9,007,199,254,740,992. Giving the returned state straight back to the flow with a close event throws a RangeError before the event is handled. A retry at the same limit takes the same increment path in the failed state.

The specification leaves recovery from exhaustion open. The test accepts a RangeError on the original open. If that open succeeds, its result must remain usable by the state machine. An ordinary session is unlikely to reach this limit through repeated loads.
