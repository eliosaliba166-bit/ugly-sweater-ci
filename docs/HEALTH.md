# Health score and sweater size

Public view: failures and flaky candidates only. Skipped jobs do not reduce named repository scores because matrix and conditional workflows routinely skip jobs. The sweater still displays skipped jobs as decorative holes. This snapshot is not a rating of a project.

The score starts at 100. Subtract 8 for each failing check, 4 for each flaky check, and 2 for each skipped check. For the last 12 recorded fetches, subtract up to 20 more points in proportion to non-green runs: `round((1 - green_runs / history_length) * 20)`. Clamp the result to 0–100. An empty history has no history penalty. Inputs are bounded to avoid overflow.

| Score | Size | Label |
|---:|:---:|---|
| 90–100 | XS | Tiny triumph |
| 75–89 | S | Snugly stable |
| 55–74 | M | Mildly mended |
| 35–54 | L | Large log energy |
| 15–34 | XL | Extra loose threads |
| 0–14 | XXXL | The build ate the yarn |

The sweater displays at least one decorative patch; it adds one for each ten points below 100, on top of failure patches. This is an illustration, not a count of extra failing checks.
