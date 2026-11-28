---
name: check-sample
description: >-
  Run (/check-sample) to execute the full plan review on the Owner's sample plan
  and compare matches, misses, and false alarms against the Owner's answer key in samples/.
---

# /check-sample — Sample Plan Verification

Run the NirmanSathi review against the Owner's sample plan and score it honestly against the answer key in `samples/`:

1. **Verify Owner files exist:** Confirm the sample plan, hand-written plan data, and answer key exist in `samples/`, and rules exist in `knowledge/`. If missing, stop and ask the Owner.
2. **Never edit `samples/` or `knowledge/`.**
3. **Test through the real flow:**
   - Upload the sample plan through the real upload path (or test harness feeding the real extraction + rule-engine pipeline).
   - Compare extracted plan data room-by-room, door-by-door, window-by-window against the hand-written data.
   - Run the deterministic rule engine on the confirmed plan data against `knowledge/`.
4. **Report exact comparison against the answer key:**
   - **Matched mistakes:** planted issues found with correct label and source clause.
   - **Missed mistakes:** planted issues not flagged (must be 0 before Step 5/12 passes).
   - **False alarms:** items flagged that are not issues in the answer key (must be 0).
5. Present exact numbers and file/test outputs without hiding any failures.
