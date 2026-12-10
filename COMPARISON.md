# Direct and staged Qwen comparison

Both modes used `qwen2.5-coder:3b` on the same four synthetic Python changes. Results are from recorded runs; incomplete reviews count as abstentions.

| Change | Direct (`cra-batch-suYab6`) | Staged initial (`cra-batch-9Ufy4O`) | Staged fixed (`cra-batch-dZU5gI`) | Direct (s) | Staged initial (s) | Staged fixed (s) |
|---|---|---|---|---:|---:|---:|
| eligible.py | Flagged regression, misstated BEFORE age 18 as False | Incomplete (unmatched_evidence) | Flagged regression, accurate BEFORE True / AFTER False for age 18 | 9.705 | 4.092 | 6.797 |
| discount.py | Correct regression and correction | Incomplete (unmatched_evidence) | Flagged regression, accurate BEFORE 90.0 / AFTER 10.0 for price 100 | 1.591 | 3.055 | 6.487 |
| double.py | Correct clean verdict, repetitive | Incomplete (unmatched_evidence) | Clean verdict (`equivalent_behavior`) | 22.594 | 3.290 | 5.578 |
| is_closed.py | Correct clean verdict | Incomplete (unmatched_evidence) | Clean verdict (`equivalent_behavior`) | 1.875 | 3.460 | 5.161 |

- **Direct baseline**: 4/4 verdicts, 2/2 bugs caught, 0/2 false alarms, 3/4 accurate explanations in 35.765s.
- **Staged initial**: 0/4 verdicts (4/4 abstained due to multi-line `BEFORE (base revision)` / `AFTER (proposed revision)` evidence failing single-line equality) in 13.897s.
- **Staged fixed**: 4/4 verdicts, 2/2 bugs caught, 0/2 false alarms, 0/4 abstentions, 4/4 accurate before/after explanations in 24.023s.

## Fresh-diff and multilingual/tone observations
- On 5 unseen diffs (`average.py`, `clamp.js`, `total.js`, `greet.js`, `is_positive.py`), `qwen2.5-coder:3b` achieved 5/5 bug-vs-clean detection (3/3 bugs flagged with right fixes, 0/2 false alarms, 0/5 abstentions), but misstated concrete runtime values on `clamp.js` and `total.js`.
- Asking `qwen2.5-coder:3b` to translate or paraphrase verified findings into Hindi, Bengali, Assamese, or non-Professional tones in-model either reverted to English, looped in Bengali, or inverted technical facts (`True`/`False`). To preserve technical accuracy across all languages and tones, verified findings are kept intact while headers, labels, verdicts, and tone framing are localized deterministically.
