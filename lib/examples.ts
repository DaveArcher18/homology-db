/** Named queries that demonstrate the AND. Each is checked against the corpus. */
import type { Condition } from "./conditions";

export type ExampleQuery = { label: string; conditions: Condition[] };

export const EXAMPLE_QUERIES: ExampleQuery[] = [
  {
    label: "3- and 2-torsion in homology",
    conditions: [
      { kind: "torsion", coefficient: "Z", variant: "homology", degree: null, n: 3 },
      { kind: "torsion", coefficient: "Z", variant: "homology", degree: null, n: 2 },
    ],
  },
  {
    label: "Z/2 in H² with Sq² ≠ 0",
    conditions: [
      {
        kind: "group", coefficient: "Z", variant: "cohomology",
        degree: 2, rank: 0, orders: [2],
      },
      { kind: "steenrod", prime: 2, op: "Sq", power: 2, degree: 2 },
    ],
  },
  {
    label: "Z ⊕ Z/2 in H₁ and 2-torsion in H²",
    conditions: [
      {
        kind: "group", coefficient: "Z", variant: "homology",
        degree: 1, rank: 1, orders: [2],
      },
      { kind: "torsion", coefficient: "Z", variant: "cohomology", degree: 2, n: 2 },
    ],
  },
  {
    label: "w₂ ≠ 0 with Sq² ≠ 0",
    conditions: [
      { kind: "characteristic", field: "w", degree: 2, state: "nonzero" },
      { kind: "steenrod", prime: 2, op: "Sq", power: 2, degree: null },
    ],
  },
  {
    label: "2-torsion in H₁ and H²",
    conditions: [
      { kind: "torsion", coefficient: "Z", variant: "homology", degree: 1, n: 2 },
      { kind: "torsion", coefficient: "Z", variant: "cohomology", degree: 2, n: 2 },
    ],
  },
];
