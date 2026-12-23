# Airtel Internet Support Voice Agent

Inbound voice agent (Bolna) for "my internet is not working" calls. Mesa School case study using a mock API and mock data. Not affiliated with Airtel.

**Flow:** verify_account > data left? > check_outage > run_line_test > self-fix > clear yes > raise_ticket > slow ID readback. For a human handoff the agent says a polite transfer line and ends the call (simulated: no live transfer in this build).

| Path | What it is |
|---|---|
| `prompt/system_prompt.md` | System prompt |
| `tools/*.json` | 4 API tools (class key replaced by a placeholder) |
| `evals/eval_set.csv` | Test cases and test log |
| `scripts/deploy.py` | Creates or updates the agent through the Bolna API |

**Stack:** Deepgram Nova-3, GPT-4.1 mini, ElevenLabs Flash v2.5.

Copy `.env.example` to `.env`, fill it in, then run `python3 scripts/deploy.py`.
