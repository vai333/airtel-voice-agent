# Airtel Internet Support Voice Agent

Inbound voice agent (Bolna) for "my internet is not working" calls. Mesa School case study using a mock API and mock data. Not affiliated with Airtel.

**Live demo:** https://airtel-voice-agent.vercel.app (backup: https://vai333.github.io/airtel-voice-agent/) · **Pitch deck:** [Final_Pitch_deck.pdf](Final_Pitch_deck.pdf)

**Flow:** verify_account > data left? > check_outage > run_line_test > self-fix > clear yes > raise_ticket > slow ID readback. For a human handoff the agent says a polite transfer line and ends the call (simulated: no live transfer in this build).

| Path | What it is |
|---|---|
| `prompt/system_prompt.md` | System prompt |
| `tools/*.json` | 4 API tools (class key replaced by a placeholder) |
| [`Prompt_Tools_TestLog.pdf`](Prompt_Tools_TestLog.pdf) | Prompt, tool JSON and test log in one PDF |
| [`Eval_Set.pdf`](Eval_Set.pdf) | Eval set: 25 test cases, rubric, results and call log |
| `evals/eval_set.csv` | The same test cases and results as a table |
| `web/` | Live demo site (3D mic, web call, balance), hosted on Vercel |
| `docs/index.html` | Simple backup call page |
| `deck/` | Source of the pitch deck |
| `scripts/deploy.py` | Creates or updates the agent through the Bolna API |

**Languages:** English, Hindi and Hinglish.

**Stack:** Deepgram Nova-3 in Hindi mode (backups: Soniox, Sarvam), GPT-4.1, ElevenLabs Flash v2.5.

Copy `.env.example` to `.env`, fill it in, then run `python3 scripts/deploy.py`.
