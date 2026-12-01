# Draft glossary — for Gabriel

**We are starting the vocabulary fresh.** The old glossary was two hundred lines and
already contradicted itself in places. It is an input, not authority. This sheet is
the beginning of the new one.

**Why it matters.** The same word has to mean the same thing in four places: the
conversation, the documentation, the database columns, and the words on the page.
When it doesn't, people quietly disagree while using identical sentences.

**The rule.** One term, one meaning, plus an *avoid* list. A term enters the glossary
when it first appears in code or on the page, not when someone remembers to add it.

---

## 1. Proposed terms

Say "yes" or correct me.

| Term | Meaning | Avoid |
| --- | --- | --- |
| **Conceptual space** | A named, citable mathematical space or homotopy type, which may have several concrete presentations | object, canonical model |
| **Conceptual spectrum** | A named, citable stable homotopy type, independent of any particular unstable realization | stable space |
| **Presentation** | One concrete finite presentation of a space: a specific triangulation or finite CW structure. *(Deferred from v0.1.)* | model, representation |
| **Homology assertion** | One sourced claim about one group, at one degree, for one coefficient system and convention | homology value, fact |
| **Coefficient system** | The ring or field a group is computed over, with its parameters | coefficients (bare) |
| **Convention** | The grading and reduced/unreduced rules under which a claim is interpreted | reduced flag |
| **Coverage** | A claim that nothing is missing over a stated range, including an explicit vanishing bound above it | completeness, last computed degree |
| **Snapshot** | An immutable, citable release view of records and selected claims | latest data |

## 2. Terms I am still unsure about

### "Presentation" instead of "Model"

Mathematics uses *model* for a structure satisfying a theory; common usage means a
machine-learning model. We mean a concrete triangulation. My proposal is
**presentation**, which is what the algorithms actually consume.

**Options:** (a) Presentation (my preference), (b) Realization, (c) Model.

### "Coverage" instead of "Completeness"

"Complete" already carries three meanings: a complete metric space, a complete
variety, a complete theory. Ours would be a fourth.

**Options:** (a) Coverage (my preference), (b) Completeness region, (c) Known range.

### "Space" on the page

I write **Conceptual space** in documentation, but pages will say "space". LMFDB
calls these things *objects*, which collides with category theory.

**Options:** (a) Conceptual space in docs, "space" on pages, (b) Subject,
(c) something you prefer.

### The trust words

I currently have four and they blur:

- **Knowledge state** — exact, bounded, conjectural, unknown, not applicable.
- **Review state** — has a human looked at this record?
- **Release status** — is the whole corpus externally reviewed?
- **Reliability** — how was it computed, and was it cross-checked?

**Question:** is that the split you would draw? Which of these should merge?

### "Family"

Used both for a mathematical family of spaces and for a grouping in the interface.

**Options:** (a) one word, context decides; (b) **Mathematical family** versus
**browse group**.

## 3. Terms that are ours, not yours

System vocabulary, listed so you know they are not claims about mathematics:
*assertion → snapshot → release*, *query*, *page*, *filter*. Push back if any of them
implies something mathematical that is false.

## 4. Where a term has to appear

| Term | Page label | Schema | Documentation |
| --- | --- | --- | --- |
| Conceptual space | space title | `space` | `GLOSSARY.md` |
| Coefficient system | coefficient picker | `coefficient_system` | `GLOSSARY.md` |
| Convention | convention note | `convention` | `GLOSSARY.md` |
| Homology assertion | table row | `homology_assertion` | `GLOSSARY.md` |
| Coverage | coverage line above the table | `coverage` | `GLOSSARY.md` |

If a word appears in one of those places and not the others, something has drifted.

## 5. What happens after

- The old glossary is archived as historical; a new `GLOSSARY.md` is written from
  this sheet within a day of the meeting.
- Every renamed term gets a matching rename in the schema columns and the page
  labels, in the same change.
- If a term is genuinely contested, the decision and its reason are recorded, so a
  future reader does not re-litigate it.
