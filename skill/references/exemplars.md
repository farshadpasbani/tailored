# Exemplars: what good reads like

Read this before authoring. The gates catch wrongness; this file is the only
place the pipeline says what *good* is. All examples use the fictional Alex
Rivers (a data engineer who came from cartography). Imitate the moves, never
the sentences: every sentence here would fail the distinct gate if it
appeared in a real document, and that is the point.

## The Yate-flow cover note (imitate this shape)

> **Data Engineer, Fieldfare Logistics**
>
> When a carrier feed quietly renames a column at 11pm, how many of the
> 40,000 deliveries Fieldfare re-plans that night go out wrong before anyone
> notices?
>
> I ask because your business sells one thing: a parcel inside its promised
> window on the final mile. The same-day pharmacy service you launched this
> spring shrinks that window to hours, which leaves the overnight plan no
> room to run on a feed nobody has checked.
>
> The posting asks for volume, drift control, and ownership. Volume I
> learned at Ordnance House, where I ran ingest for 130 council map feeds,
> each with a different opinion of what counts as a road. My answer to drift
> was not better parsing but a versioned contract enforced where the feed
> lands, which cut ingest incidents from 14 a month to 2. Ownership meant
> carrying the pager for that pipeline, nights included.
>
> What Fieldfare would get is a nightly re-plan that runs on feeds already
> proved sound, because proving feeds sound has been my day job for two
> years. When I broke things anyway I wrote it down, and the worst write-up,
> the night I dropped a partition of Northumberland, is pinned at the top of
> my public repo.
>
> I can interview from the first week of September, and if I have not heard
> back I will email again in about a week.
>
> Alex Rivers

Why this works, move by move:

- **Hook (sentence one).** A sharp question built from the posting's own
  number (40,000 nightly re-plans) and Fieldfare's named pain (carrier
  drift). Mirroring the posting's framing is legal; the test is that no
  other company's letter could open with this sentence, and this one passes.
- **Why them (second paragraph).** Proof the letter knows what Fieldfare
  sells, a delivery promise on the final mile, and where it is going, the
  same-day pharmacy launch. "Parcel", "window", "pharmacy" are nouns from
  the product domain, not from the JD's stack list; a letter that has only
  read the posting cannot produce them.
- **Match (third paragraph).** Point-by-point against the posting's top
  three requirements, each answer welded to a receipt: 130 feeds, 14
  incidents down to 2, the pager. Mirroring requirements is legal; the
  receipts are what stop it reading as an echo.
- **Proof (fourth paragraph).** Benefit-led register: the employer's gain
  comes first, then the receipt that makes it credible. The signature
  specific, the pinned Northumberland write-up, is a vulnerable beat where
  a lesser letter would put a closing boast.
- **Action close (last line).** Concrete availability plus a stated intent
  to follow up by email in about a week. Never passive, never a phone
  promise.
- **One theme still rules.** Five moves, one organising idea: reliable
  routing is won at the ingest boundary. Every requirement answered hangs
  off that idea, and nothing from the canon that does not serve it was
  invited.

## The same letter, written by the failure mode (never this)

> **Data Engineer, Fieldfare Logistics**
>
> I am writing to express my strong interest in the Data Engineer position
> at Fieldfare Logistics. With a background in cartography and several years
> of data engineering experience, I believe I am well placed to contribute
> to your team.
>
> At Ordnance House I was responsible for the ingest of 130 council map
> feeds, where I developed strong skills in data quality, schema management
> and pipeline reliability. I have also built a feed validation framework,
> contributed to an open-source schema registry, and maintain a blog of
> incident write-ups. My cartography training gives me a keen eye for
> geographic detail.
>
> I am experienced with schema drift and confident I could hit the ground
> running with your carrier feeds. My skills closely match the requirements
> in your posting.
>
> Thank you for considering my application. I look forward to hearing from
> you.
>
> Alex Rivers

Same facts, none of the moves. The hook is a mail-merge sentence; swap in
any company and nothing breaks, so it contains nothing only this letter
could say. Why-them never happens, because Fieldfare's business is gone
after its name and "your carrier feeds" is the posting talking, not the
candidate. The middle is a portfolio tour, four artefacts filed past the
reader with no organising idea, so the tailoring is left as homework for a
tired human. Every claim is a category where the good letter put a number,
"strong skills in data quality" standing where 14-to-2 should be. The close
hands the next move to the employer and waits. Every sentence would survive
the mechanical gates. That is why this file exists.

## CV summary: landing point, not thesis

Good (34 words):

> Data engineer specialising in high-volume geographic ingest. Built and ran
> the pipeline serving 130 council map feeds at Ordnance House; now applies
> the same contract-first discipline to carrier data. Python, dbt, Postgres.

Bad (same length): "Data engineer who believes the hard part is never the
model but the contract...", a summary that argues a worldview instead of
stating what the person is, does, and has shipped. Save the worldview for the
cover note's one argument, if it earns its place there.

## Skills row: selection as signal

Good: `Data platforms: Python, dbt, Postgres, Airflow, schema registries
(Confluent), data contracts`

Bad: `Data platforms: Python (pandas, polars), dbt, Postgres, MySQL,
Airflow, Dagster, Prefect, Kafka, schema registries, data contracts, data
quality, observability, lineage, governance, CDC, ELT/ETL`

The bad row is what the ats gate would love and a human skims past. Listing
only what this role needs *is* the signal: it says the candidate read the
posting and knows which of their tools this job is about. Coverage for a
stray keyword belongs in the project bullet where it actually happened.

## Bullets: result first, philosophy at most once

Good: "Cut carrier-feed incidents from 14 to 2 a month by moving validation
to ingest, with per-carrier failure budgets."

Acceptable once per CV: appending "...because drift caught at landing costs a
ticket, not a page" to the single bullet where the reasoning is the
achievement.

Bad: every bullet carrying its own "because ..." worldview clause. One
editorial aside is a person; five are a manifesto wearing a CV.
