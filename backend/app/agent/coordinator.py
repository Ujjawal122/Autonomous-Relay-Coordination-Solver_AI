import os
import json
from pathlib import Path
from typing import Literal
from dotenv import load_dotenv
from groq import Groq
from groq.types.chat import ChatCompletionToolParam

from app.models.network import RadialNetworkInput
from app.physics.fault_solver import calculate_fault_currents
from app.physics.relay_curves import audit_coordination, generate_tcc_points

# Locate and load .env file from backend directory or project root
_env_path = Path(__file__).resolve().parent.parent.parent / ".env"
if _env_path.is_file():
    load_dotenv(dotenv_path=_env_path)
load_dotenv()


def get_groq_client() -> Groq:
    """
    Initializes and returns the Groq client.
    Raises ValueError if GROQ_API_KEY is not set.
    """
    api_key = os.environ.get("GROQ_API_KEY") or os.environ.get("API_KEY")
    if not api_key:
        raise ValueError(
            "GROQ_API_KEY is not set. Please configure GROQ_API_KEY in your environment or backend/.env"
        )
    return Groq(api_key=api_key)


# IEC 60255 protection tools schema for Groq tool calling
PROTECTION_TOOLS: list[ChatCompletionToolParam] = [
    {
        "type": "function",
        "function": {
            "name": "get_current_audit",
            "description": "Evaluates the current relay settings and returns trip times, CTI, and Arc-Flash energy.",
            "parameters": {
                "type": "object",
                "properties": {},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "update_upstream_relay",
            "description": "Updates the upstream relay (R1) settings and re-runs the IEC 60255 protection audit.",
            "parameters": {
                "type": "object",
                "properties": {
                    "tms": {
                        "type": "number",
                        "description": "Time Multiplier Setting (valid range: 0.05 to 1.0)",
                    },
                    "curve_type": {
                        "type": "string",
                        "enum": ["SI", "VI", "EI"],
                        "description": "IEC 60255 curve family ('SI', 'VI', or 'EI')",
                    },
                    "plug_setting": {
                        "type": "number",
                        "description": "Current pickup multiplier (valid range: 0.5 to 1.5)",
                    },
                },
                "required": ["tms", "curve_type", "plug_setting"],
            },
        },
    },
]


def run_auto_coordination_agent(network: RadialNetworkInput) -> dict:
    """
    Runs an autonomous Protection Engineer agent using Groq API that iteratively tunes
    relay settings and verifies them against the deterministic Python physics engine.
    """
    client = get_groq_client()

    # Mutable state tracked across agent tool calls
    current_net = network.model_copy(deep=True)
    faults = calculate_fault_currents(current_net)
    bus2_fault = faults["bus2_fault_amps"]
    reasoning_steps: list[str] = []

    # --- Tool Implementations ---
    def get_current_audit() -> dict:
        """Evaluates the current relay settings and returns trip times, CTI, and Arc-Flash energy."""
        audit = audit_coordination(
            current_net.upstream_relay,
            current_net.downstream_relay,
            bus2_fault,
        )
        return {
            "upstream_relay": current_net.upstream_relay.model_dump(),
            "downstream_relay": current_net.downstream_relay.model_dump(),
            "audit": audit,
        }

    def update_upstream_relay(tms: float, curve_type: Literal["SI", "VI", "EI"], plug_setting: float) -> dict:
        """Updates the upstream relay (R1) settings and re-runs the IEC 60255 protection audit."""
        try:
            tms_val = round(max(0.05, min(1.0, float(tms))), 3)
        except (TypeError, ValueError):
            tms_val = current_net.upstream_relay.tms

        try:
            ps_val = round(max(0.5, min(1.5, float(plug_setting))), 2)
        except (TypeError, ValueError):
            ps_val = current_net.upstream_relay.plug_setting

        curve_str = str(curve_type).upper().strip() if curve_type else "SI"
        curve_mapping = {
            "STANDARD INVERSE": "SI",
            "VERY INVERSE": "VI",
            "EXTREMELY INVERSE": "EI",
        }
        resolved_curve = curve_mapping.get(curve_str, curve_str)
        if resolved_curve not in ["SI", "VI", "EI"]:
            resolved_curve = "SI"

        current_net.upstream_relay.tms = tms_val
        current_net.upstream_relay.curve_type = resolved_curve  # type: ignore[assignment]
        current_net.upstream_relay.plug_setting = ps_val

        audit = audit_coordination(
            current_net.upstream_relay,
            current_net.downstream_relay,
            bus2_fault,
        )
        step_log = (
            f"Adjusted R1 -> Curve: {resolved_curve}, TMS: {current_net.upstream_relay.tms}, "
            f"PS: {current_net.upstream_relay.plug_setting} | "
            f"Result: CTI = {audit['cti_sec']}s ({audit['cti_status']}), "
            f"Arc-Flash = {audit['arc_flash_cal_cm2']} cal/cm² ({audit['arc_flash_status']})"
        )
        reasoning_steps.append(step_log)
        return audit

    tool_dispatch = {
        "get_current_audit": lambda **kwargs: get_current_audit(),
        "update_upstream_relay": lambda **kwargs: update_upstream_relay(**kwargs),
    }

    system_instruction = (
        "You are a Senior Power System Protection Engineer. Your goal is to coordinate "
        "the upstream relay (R1) with the downstream relay (R2) for a radial distribution feeder.\n"
        "Rules:\n"
        "1. First call `get_current_audit` to inspect the current CTI and Arc-Flash status.\n"
        "2. Target CTI (t_upstream - t_downstream) MUST be >= 0.30 seconds ('PASS').\n"
        "3. Target Arc-Flash Incident Energy MUST be <= 8.0 cal/cm² ('SAFE').\n"
        "4. If CTI is too low (< 0.30s), increase upstream TMS or switch curve_type (e.g., SI to VI). "
        "If Arc-Flash is too high (> 8.0 cal/cm²), reduce upstream trip time while keeping CTI >= 0.30s.\n"
        "5. Verify every change by checking the returned audit dictionary until both statuses pass.\n"
        "6. Once both CTI and Arc-Flash pass, provide a final engineering summary explaining your tuning rationale."
    )

    messages: list[dict] = [
        {"role": "system", "content": system_instruction},
        {"role": "user", "content": "Audit and auto-coordinate the protection relays for this feeder network."},
    ]

    # Models accessible on this Groq key
    primary_model = os.environ.get("GROQ_MODEL", "openai/gpt-oss-120b")
    fallback_models = [
        primary_model,
        "openai/gpt-oss-120b",
        "openai/gpt-oss-20b",
        "llama-3.3-70b-versatile",
        "llama-3.1-8b-instant",
    ]
    models_to_try = list(dict.fromkeys(fallback_models))

    engineering_summary = ""
    max_turns = 8
    last_error: Exception | None = None

    # Agent tool-execution loop
    for turn in range(max_turns):
        chat_completion = None
        for candidate_model in models_to_try:
            try:
                chat_completion = client.chat.completions.create(
                    messages=messages,  # type: ignore[arg-type]
                    model=candidate_model,
                    tools=PROTECTION_TOOLS,
                    tool_choice="auto",
                    temperature=0.1,
                )
                if chat_completion:
                    break
            except Exception as e:
                last_error = e
                continue

        if not chat_completion:
            if turn == 0:
                raise RuntimeError(
                    f"Agent failed to connect to Groq models {models_to_try}. Last error: {last_error}"
                )
            break

        assistant_msg = chat_completion.choices[0].message
        messages.append(assistant_msg)  # type: ignore[arg-type]

        if not assistant_msg.tool_calls:
            engineering_summary = assistant_msg.content or ""
            break

        for tool_call in assistant_msg.tool_calls:
            tool_name = tool_call.function.name
            raw_args = tool_call.function.arguments or "{}"
            try:
                fn_args = json.loads(raw_args) if isinstance(raw_args, str) else raw_args
            except json.JSONDecodeError:
                fn_args = {}

            if not isinstance(fn_args, dict):
                fn_args = {}

            if tool_name in tool_dispatch:
                try:
                    tool_output = tool_dispatch[tool_name](**fn_args)
                except Exception as ex:
                    tool_output = {"error": f"Tool execution failed: {str(ex)}"}
            else:
                tool_output = {"error": f"Unknown tool '{tool_name}'"}

            messages.append({
                "role": "tool",
                "tool_call_id": tool_call.id,
                "content": json.dumps(tool_output),
            })

    final_audit = audit_coordination(
        current_net.upstream_relay,
        current_net.downstream_relay,
        bus2_fault,
    )

    return {
        "optimized_network": current_net.model_dump(),
        "fault_analysis": faults,
        "curves": [
            generate_tcc_points(current_net.upstream_relay),
            generate_tcc_points(current_net.downstream_relay),
        ],
        "final_audit_report": final_audit,
        "agent_steps": reasoning_steps,
        "engineering_summary": engineering_summary,
    }
