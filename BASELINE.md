# Local Qwen baseline

Four synthetic Python changes reviewed with Qwen2.5-Coder 3B. Scores reflect a manual reading of the saved responses. The Python examples below check the expected behavior.

| File | Input | Before | After | Review | Time |
|---|---|---|---|---|---|
| eligible.py | 18 | True | False | Partial. Correct fix, but the stated BEFORE value for 18 is wrong. | 7.53 s |
| discount.py | 100 | 90.0 | 10.0 | Correct regression and correction under the fixture contract. | 1.60 s |
| double.py | 5 | 10 | 10 | Correct clean verdict. The response repeated it across 20 examples. | 22.85 s |
| is_closed.py | 'closed' | True | True | Correct clean verdict. | 1.86 s |

Detection on this batch: 2/2 buggy changes flagged, 0/2 clean changes falsely flagged. Three of four explanations were fully correct. The separate average fixture is excluded. The new staged pipeline has no live score yet.
