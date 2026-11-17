# Language sheet — draft for Gabriel

**Why this exists.** The same word has to mean the same thing in four places: the
conversation, the documentation, the database columns, and the words on the page.
When it doesn't, people quietly disagree while using identical sentences. I would
like to settle the vocabulary with you before it hardens.

**The rule.** One term, one meaning. Each term carries an *avoid* list, so we know
what not to say. A term enters the glossary when it first appears in code or on the
page, not when someone remembers to add it.

---

## 1. Terms I would like you to ratify

Short definitions; say "yes" or correct me.

| Term | Meaning as I use it | Avoid |
| --- | --- | --- |
| **Conceptual space** | A named, citable mathematical space or homotopy type, which may have several concrete presentations | object, canonical model |
| **Conceptual spectrum** | A named, citable stable homotopy type, independent of any particular unstable realization | stable space |
| **Model** | One concrete finite presentation of a space: a specific triangulation or finite CW structure | representation, raw space |
| **Homology assertion** | One sourced claim about one group, at one degree, for one coefficient system and convention | homology value, fact |
| **Coefficient system** | The ring or field a group is computed over, with its parameters | coefficients (bare) |
| **Convention** | The grading and reduced/unreduced rules under which a claim is interpreted | reduced flag |
| **Completeness region** | A claim that nothing is missing over a stated range, including an explicit vanishing bound above it | last computed degree |
| **Snapshot** | An immutable, citable release view of records and selected claims | latest data |

## 2. Terms I am worried about

These are the ones where I think our usage could mislead a mathematician. For each:
the ambiguity, then the options I can see.

### "Model"

In mathematics a model is a structure satisfying a theory; in common speech it is a
machine-learning model. I use it for *a concrete triangulation*. That is a lot of
weight on one word.

**Options:** (a) keep **Model**; (b) switch to **Presentation**; (c) **Realization**.
My preference is (b) — "presentation" is what the algorithms actually consume.

### "Completeness"

"Complete" already means three different things in mathematics: a complete metric
space, a complete variety, a complete theory. I use it for *"we know everything in
this range"*.

**Options:** (a) keep **Completeness region**; (b) **Coverage region**; (c) **Known
range**. My preference is (b), which does not collide with anything.

### "Space"

I write **Conceptual space** to avoid saying "space" bare, but the pages will
inevitably say "space". LMFDB calls these things *objects*, which collides with
category theory.

**Options:** (a) Conceptual space, page heading "Space"; (b) **Subject**;
(c) something you prefer.

### "Assertion" versus "claim"

I use both in the glossary, sometimes in the same sentence. They should be one word.

**Options:** pick **assertion** (my preference) or **claim**, and stick to it.

### The trust words

I currently have four, and they blur together:

- **Knowledge state** — is the mathematics exact, bounded, conjectural, unknown?
- **Review state** — has a human looked at this record?
- **Release status** — is the whole corpus externally reviewed?
- **Reliability** — how was it computed, and was it cross-checked?

**Question:** is that four-way split the one you would draw? If not, which of these
should merge?

### "Family"

Used both for a mathematical family of spaces and for a grouping in the interface.
**Options:** (a) keep one word and rely on context; (b) **Mathematical family** vs
**browse group**.

## 3. Terms that are mine, not yours

Listed so you know they are system vocabulary and not claims about mathematics:
*assertion → snapshot → release*, *query*, *page*, *filter*, *completeness display*.
Push back if any of them implies something mathematical that is false.

## 4. What happens after

- The glossary is updated within a day of the meeting, with your corrections.
- Every renamed term gets a matching rename in the schema columns and the page
  labels, so the word is identical in all four places.
- If a term turns out to be genuinely contested, it is recorded as a decision with
  the reason, so a future reader does not re-litigate it.

## 5. Where a term has to appear

| Term | Page label | Schema | Documentation |
| --- | --- | --- | --- |
| Conceptual space | space title | `space` | `GLOSSARY.md` |
| Coefficient system | coefficient picker | `coefficient_system` | `GLOSSARY.md` |
| Convention | convention note | `convention` | `GLOSSARY.md` |
| Homology assertion | table row | `homology_assertion` | `GLOSSARY.md` |
| Completeness region | coverage line | `completeness_region` | `GLOSSARY.md` |

If a word appears in one of those places and not the others, something has drifted.
