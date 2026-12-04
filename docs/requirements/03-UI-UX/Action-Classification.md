# Action candidate classification

All 3,933 original UI IDs/node IDs are preserved. Classification is a deterministic source-level review: own reaction metadata, named component/navigation/input and label context. It is not mouse-hit testing or executable UI verification. FRAME/INSTANCE/TEXT alone never proves a unique control. Static labels reference their nearest established control, avoiding duplicate-button counts; wrappers retain original reactions.

| Classification | Rows |
| --- | --- |
| Actual interactive control | 63 |
| Ambiguous candidate | 12 |
| Component wrapper | 463 |
| Form control | 30 |
| Navigation control | 2140 |
| Static text | 1051 |
| Table action | 174 |

63 independent control candidates are bound to 30 reusable high-value behavior contracts (ACT-M1-009 and five reclassified M1 controls added 2026-11-19). Repeated sidebar instances remain repeated design nodes; this count is not unique product operations. Unmatched interactive controls remain unresolved.

[Contracts](Action-Behavior-Contracts.md) · [Exact bindings](Action-Contract-Bindings.csv). Candidate categories with no rows may include decorative/layout because the original extraction selected FRAME/TEXT/INSTANCE only.
