"""Create or update the Bolna agent from prompt/ and tools/.

  python3 scripts/deploy.py            # main agent
  python3 scripts/deploy.py --broken   # copy with a wrong class key (scenario 10)

Secrets come from .env (git-ignored) and are injected only at deploy time.
"""
import json, sys, urllib.error, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.bolna.ai/v2/agent"
WELCOME = ("Hello, नमस्ते! Welcome to Airtel internet support. This is Maya. "
           "You can speak in English or Hindi. How can I help you today?")
TOOL_ORDER = ["verify_account", "check_outage", "run_line_test", "raise_ticket"]
HANGUP = """Decide whether this phone call is complete.
Answer yes if the assistant has said "I am transferring your call", or has said "Thank you for calling Airtel" as a goodbye, or the same in Hindi ("transfer कर रही हूँ", "call करने के लिए धन्यवाद"), or the caller clearly said goodbye.
An offer such as "Would you like me to connect you to a human specialist?" is a question, not a transfer: answer no.
Answer no if the caller is trying a fix, looking for a number, waiting for a tool, or has been asked a question that is not answered yet."""


def env():
    lines = (ROOT / ".env").read_text().splitlines()
    return dict(l.split("=", 1) for l in lines if "=" in l and not l.startswith("#"))


def api_tools(e, broken):
    tools, params = [], {}
    key = "Bearer wrong-key-for-test" if broken else f"Bearer {e['MESA_API_TOKEN']}"
    for name in TOOL_ORDER:
        t = json.loads((ROOT / "tools" / f"{name}.json").read_text())
        v = t.pop("value")
        v["api_token"] = key
        v["param"] = json.dumps(v["param"])
        tools.append(t)
        params[name] = v
    return {"tools": tools, "tools_params": params}


def payload(e, broken):
    return {
        "agent_config": {
            "agent_name": "Airtel Internet Support" + (" - scenario 10 wrong key" if broken else ""),
            "agent_type": "other",
            "agent_welcome_message": WELCOME,
            "webhook_url": None,
            "tasks": [{
                "task_type": "conversation",
                "toolchain": {"execution": "parallel", "pipelines": [["transcriber", "llm", "synthesizer"]]},
                "tools_config": {
                    "input": {"provider": "plivo", "format": "wav"},
                    "output": {"provider": "plivo", "format": "wav"},
                    # Nova-3 Hindi mode follows Hindi, English and a mix of both, and runs on Bolna's India servers.
                    "transcriber": {"provider": "deepgram", "model": "nova-3", "language": "multi-hi",
                                    "stream": True, "encoding": "linear16", "sampling_rate": 16000,
                                    "endpointing": 450, "keywords": "Airtel,Xstream Fiber,broadband,router",
                                    # If it cannot connect, the call moves on instead of dropping.
                                    "fallbacks": [
                                        {"provider": "soniox", "model": "stt-rt-v5", "language": "hi", "endpointing": 450,
                                         "stream": True, "encoding": "linear16", "sampling_rate": 16000},
                                        {"provider": "sarvam", "model": "saaras:v4", "language": "hi", "endpointing": 450,
                                         "stream": True, "encoding": "linear16", "sampling_rate": 16000}]},
                    "llm_agent": {"agent_type": "simple_llm_agent", "agent_flow_type": "streaming",
                                  "llm_config": {"provider": "azure", "family": "openai", "model": "azure/gpt-4.1",
                                                 "fallbacks": [{"provider": "openai", "model": "gpt-4.1"}],
                                                 "agent_flow_type": "streaming", "temperature": 0.1,
                                                 "max_tokens": 220, "request_json": False}},
                    "synthesizer": {"provider": "elevenlabs", "stream": True, "caching": True,
                                    "buffer_size": 120, "audio_format": "wav",
                                    "provider_config": {"voice": "Tripti - Calm and Experienced",
                                                        "voice_id": "MwUMLXurEzSN7bIfIdXF",
                                                        "model": "eleven_flash_v2_5", "speed": 0.95,
                                                        "temperature": 0.5, "similarity_boost": 0.75}},
                    "api_tools": api_tools(e, broken),
                },
                "task_config": {
                    "optimize_latency": True, "incremental_delay": 400,
                    "number_of_words_for_interruption": 1, "interruption_backoff_period": 100,
                    # Long silence limit: callers walk to the fiber box during the self-fix step.
                    "hangup_after_silence": 35, "trigger_user_online_message_after": 18,
                    "check_if_user_online": True, "check_user_online_message": "Take your time. I am still here.",
                    "hangup_after_LLMCall": True, "call_cancellation_prompt": HANGUP,
                    # Hard stop: no call can run or bill past 4 minutes. Longest full call so far: 111 s.
                    "call_terminate": 240, "backchanneling": False, "ambient_noise": False,
                    "voicemail": False, "use_fillers": False,
                },
            }],
        },
        "agent_prompts": {"task_1": {"system_prompt": (ROOT / "prompt" / "system_prompt.md").read_text()}},
    }


def call(method, url, e, body=None):
    r = urllib.request.Request(url, method=method, data=json.dumps(body).encode() if body else None,
                               headers={"Authorization": f"Bearer {e['BOLNA_API_KEY']}",
                                        "Content-Type": "application/json", "User-Agent": "deploy-script"})
    try:
        return json.load(urllib.request.urlopen(r, timeout=60))
    except urllib.error.HTTPError as err:
        sys.exit(f"{method} {url} -> {err.code}: {err.read().decode()[:1500]}")


if __name__ == "__main__":
    broken = "--broken" in sys.argv
    e = env()
    idf = ROOT / ("agent_id_broken.txt" if broken else "agent_id.txt")
    if idf.exists():
        aid = idf.read_text().strip()
        call("PUT", f"{API}/{aid}", e, payload(e, broken))
        print("updated", aid)
    else:
        aid = call("POST", API, e, payload(e, broken))["agent_id"]
        idf.write_text(aid + "\n")
        print("created", aid)
