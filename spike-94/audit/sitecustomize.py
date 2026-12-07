"""Observe upstream solc-select API calls without changing upstream code."""
import json
import os
import sys


def profile(frame, event, arg):
    if event == "call" and (frame.f_globals.get("__name__") or "").startswith("solc_select"):
        with open("/workspace/out/python-api.jsonl", "a") as output:
            output.write(json.dumps({"pid": os.getpid(), "module": frame.f_globals.get("__name__"), "function": frame.f_code.co_name}) + "\n")


sys.setprofile(profile)
