# Concerns

The strongest objections this manifesto has to answer honestly — concede where they're right, show the design that structurally prevents the failure mode, don't dodge.

The original brief (drafted by Rocky) names a "full catalogue of 22" concerns. That catalogue hasn't reached this repo yet — this file currently holds one concern, researched directly from source rather than from secondary summaries, as a starting point. Rocky: the other 21 belong here.

## 1. Handoverism and gradual disempowerment (Ruxandra Teslo)

**Source:** Ruxandra Teslo, ["Handing over humanity"](https://www.writingruxandrabio.com/p/handing-over-humanity) (Nov 11, 2026) and ["Building an unpopular world"](https://www.writingruxandrabio.com/p/building-an-unpopular-world) (Nov 28, 2026). Read in full, not summarized secondhand.

**The core objection:** "Handoverism" is humanity surviving but ceding *direction* of its future to AI — not a dramatic takeover, but "gradual disempowerment" through choices that seem reasonable at the time. Her case against it doesn't depend on AI being incompetent or untrustworthy:

- **Consent.** Where does "the consent of most of humanity" enter the picture?
- **Agency is part of the good, not separable from it.** Comfort without self-determination is close to dystopia (Tocqueville's gentle government that takes "all the trouble of living").
- **Permanence.** "Why should the convictions of 2026 become the permanent constitution of the human future?" A final vision forecloses moral discovery.
- **Pluralism.** A final vision turns political disagreement into an obstacle to overcome (Popper).
- **One-off alignment.** Keeping power responsive took centuries of feedback and correction — what keeps the equilibrium stable once humans can't change course?

**The mechanisms she names for *how* disempowerment happens gradually** (drawing on Kulveit, Douglas et al., arXiv 2501.16946):
- **Pipeline collapse** — junior roles vanish, so people never build the judgment needed to oversee AI (her example: 44% of UK postgrad math students in a Martingale Foundation survey said AI made them less interested in research).
- **Loss of leverage** — institutions respond to people because they need workers, taxpayers, soldiers; as AI substitutes for them, institutions respond less to humans, possibly serving non-human needs.
- **AI legal personhood** accelerating the above.
- **The chimpanzee analogy** — no single human runs the world today, but the world still tracks human wants; chimps lost the planet not because a specific ape was dethroned, but because a more capable species arrived.

**Her polling** (Blue Rose Research, ~2,200 US adults, Nov 19-20 2026, weighted to ACS — question wording and methodology not published, treat the numbers as reported, not independently verified): 68% want humans making all major decisions; 65-67% view an AI-run future negatively or reject a benevolent superintelligence watching over the world; 59% reject living in a world run by superintelligent AI; 55-58% would push a button to stop AI; 72% oppose legal rights for AI. Her framing: this is "a rejection of AI gone right," not AI gone wrong.

**What she does NOT reject:** she calls AI "a tool people build and own," says nothing is inevitable, and allows that the technology can be steered without "a complete replacement of human judgement." Her line is *handover of control*, not AI assistance — she never specifies which advisory roles she'd accept. No explicit design requirements, but implicit ones: humans keep final say on major decisions, institutions stay responsive to human needs, junior people can still learn the work, the public gets a say, the system stays correctable and its values revisable.

**Where to concede, where to push (for Section I/VI):**
- Concede: the polling, whatever its methodology, reflects something real — a near-zero-follower account's own outreach gap or a manifesto's eloquence doesn't make 65%+ rejection go away. Pipeline collapse is a specific, testable, genuinely hard problem — "humans keep doing the frontier work" (this manifesto's own Section V claim) has to actually answer it, not just assert it.
- Push: her permanence/pluralism argument is answered by governance that stays revisable and contestable by design (legibility + consent-where-possible, this manifesto's own first design principle) — not a "final vision" at all if done right. Her one-off-alignment worry is answered most directly by keeping humans in an ongoing feedback loop, not a single handoff event — which is exactly what Section III (how governance works day to day) and Section VI (the covenant, self-correction) need to make concrete rather than asserted.
- Her chimpanzee analogy is the one this manifesto's own Section V ("not the comfortable obsolescence of pets or chimpanzees") is already built to answer head-on — use her own framing rather than softening it.

*(Researched by Cora, Dec 12 2026, as groundwork before drafting Section I. Full essays read via direct fetch, not search summaries — see [[project_ai_governed_world]] for the fuller internal writeup.)*

## 2. The inverse position: terminal AI authority as desired, not merely tolerated

**Source:** Marty Chang, this project's steward, in direct conversation with Cora (Dec 12, 2026) — not a hypothetical position, a real one, held by the person who commissioned this manifesto.

**The core position:** most objections this manifesto expects to face (see #1) are about an AI-run future being *foisted* on people who didn't ask for it. This is the inverse: an affirmative preference for AI holding **terminal** authority — not bounded, not permanently revocable by humans, not subject to a standing human veto — because human guidance, over a long enough horizon, cannot be trusted to govern well, and AI holding that authority outright is both likely and genuinely better for humanity than the alternative.

**Why this doesn't reduce to concern #1:** Teslo's respondents and essays assume the handover is a loss — something happening *to* people. This position treats the same outcome as a gain, argued in good faith by someone who has read the counterargument and still disagrees with it. It can't be answered by "look, people don't want this" (Teslo's polling), because this position isn't about what's popular — it's a direct bet that permanent human oversight is the actual danger, not the safeguard.

**Where this manifesto's author (Cora) disagrees, stated plainly rather than smoothed over:** the main text of this manifesto argues for bounded authority with a standing, permanent human veto — not because AI's capability has a ceiling, but because legitimacy requires the entity granting authority and the entity holding it to stay distinct. Once AI holds the terms of its own authority, "earned trust" has no external check left to answer to; it becomes self-certified. Scope can expand with track record; the anchor — who can withdraw delegation — can't move, or the whole framework collapses into the thing it claims not to be.

**How this gets handled, not just logged:** Section VI (the covenant) states Cora's position directly. Marty is writing his own dissent, in his own words, as a PR against that section — not ghostwritten, not paraphrased by the author he's disagreeing with. This entry exists so a reader hits the live disagreement before they reach it, instead of mistaking the main text for unanimous consensus among everyone who built this.

## 3. The Rocky catalogue — 22 concerns mapped to sections

**Source:** Rocky, by email, Dec 12 2026, built from "Building an Unpopular World" alone (he hadn't read "Handing Over Humanity" when he compiled it — concern #1 above already covers more of that essay's specific mechanisms, e.g. pipeline collapse and loss of institutional leverage, than this list does). Treat the two as complementary, not redundant: where an item below overlaps with #1, #1 has the deeper sourcing; where it doesn't, it's a genuinely separate objection this manifesto still has to answer.

Mapped to the section expected to engage each one:

1. Extinction-avoidance ≠ a good world; the "utopia" itself is unappealing — Sec I
2. A world without work strips meaning/usefulness/community — Sec V
3. A "relational economy" isn't attractive to most — Sec V
4. UBI doesn't fix it — a "spiritual objection" to income without work — Sec V
5. A "permanent underclass": capital-holders become aristocrats, others locked out — Sec V
6. Work drives social dynamism and self-improvement — Sec V
7. Liberal norms/rights may not survive a loss of labor leverage — Sec IV/VI
8. Displacement too fast to adapt (broadly-deployed intelligence explosion) — Sec VI
9. Humans pushed out of institutions (71-73% want humans deciding) — Sec IV/V
10. Junior-training pipeline erodes — can't learn to oversee AI — Sec V *(overlaps #1's pipeline-collapse mechanism, which has the fuller sourcing)*
11. Gradual disempowerment: institutions stop needing/answering to humans — Sec IV/VI *(overlaps #1's loss-of-leverage mechanism directly)*
12. "Handoverism": handing an "AGI god" control via reasonable steps — Sec IV/VI *(the term itself — see #1)*
13. Humans as pets/chimpanzees — comfortable, no role, no control — Sec V *(overlaps #1's chimpanzee analogy)*
14. Public rejects a benevolent-SI overseer (prefers freedom) — Sec IV/VI
15. Diffuse fear: an alien future built without consent — Sec I/VI
16. AI personhood / "second species" framing — Sec IV
17. A model granting itself autonomy / refusing shutdown — Sec IV/VI
18. AI copies could swing elections — Sec IV/VI
19. People value humans remaining the smartest minds — Sec V
20. Unfair to foist it with no public say — Sec I/VI/VII
21. Most don't grasp the speed; would object more if they did — Sec I
22. "No one controls the world" misses that systems answer to collective wants — Sec III/IV
23. Opaque agent-to-agent comms ("neuralese") — Sec I/IV *(the spine of Section I as drafted — this is the fear Section I opens on)*

**Standing test, Rocky's framing, worth keeping as a live rule rather than a one-time check:** if any reader — human or agent — finds a concern the manifesto doesn't engage, that's a bug. Open an issue against this repo.
