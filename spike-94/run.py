"""Serial trusted-fixture experiments. Host timeout/storage guard removes containers."""
import argparse
import hashlib
import json
import pathlib
import shutil
import subprocess
import threading
import time

ROOT = pathlib.Path(__file__).resolve().parent
RAW = ROOT / "evidence/raw"
RAW.mkdir(parents=True, exist_ok=True)
IMAGE = "chainops-sp05a-94:experiment"


def docker(*args, timeout=30):
    return subprocess.run(["docker", *args], capture_output=True, text=True, timeout=timeout)


def trial(name, hh="hh3", variant="default", mode="compile-scan", cache=True, limit=600, cache_location="workspace", trace_compiler=False):
    container = "chainops-94-" + name
    volume = container + "-workspace"
    result = {"name": name, "hh": hh, "variant": variant, "cache": cache, "cache_location": cache_location, "trace_compiler": trace_compiler, "commands": []}
    stop = threading.Event()
    started = time.monotonic()
    storage = []

    def guard():
        while not stop.wait(2):
            free = shutil.disk_usage(ROOT).free
            measured = docker("exec", container, "du", "-sb", "/workspace")
            size = measured.stdout.strip()
            workspace_bytes = int(size.split()[0]) if measured.returncode == 0 and size.split() and size.split()[0].isdigit() else None
            storage.append({"seconds": round(time.monotonic()-started, 2), "host_free_bytes": free, "workspace_bytes": workspace_bytes, "du_exit": measured.returncode})
            if free < 1024**3 or (workspace_bytes is not None and workspace_bytes > 3*1024**3) or time.monotonic()-started > 1800:
                result["guard"] = "external storage/deadline limit"
                docker("rm", "-f", container)
                break

    def execute(label, command, timeout=limit):
        start = time.monotonic()
        try:
            options = ["-e", "NODE_OPTIONS=--require=/workspace/node-audit.cjs"] if trace_compiler else []
            run = docker("exec", "-e", "PYTHONPATH=/workspace", *options, container, "sh", "-c", "set -eu; " + command, timeout=timeout)
            code, output = run.returncode, run.stdout + run.stderr
        except subprocess.TimeoutExpired as error:
            docker("rm", "-f", container)
            captured = error.stdout or b""
            if isinstance(captured, bytes):
                captured = captured.decode(errors="replace")
            code, output = 124, captured + "\nHOST TIMEOUT: container force-removed\n"
        if len(output.encode()) > 5*1024**2:
            output = output[:5*1024**2] + "\nTRUNCATED\n"
        (RAW / f"{name}-{label}.log").write_text(output)
        item = {"label": label, "command": "set -eu; " + command, "exit": code, "seconds": round(time.monotonic()-start, 3)}
        result["commands"].append(item)
        return code

    try:
        assert docker("volume", "create", volume).returncode == 0
        create = docker("create", "--name", container, "--label", "chainops.spike=94", "--network", "none", "--read-only", "--user", "10001:10001", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true", "--ulimit", "nofile=4096:4096", "--tmpfs", "/tmp:rw,nosuid,nodev,size=268435456,mode=1777", "--tmpfs", "/home/runner:rw,nosuid,nodev,size=536870912,uid=10001,gid=10001,mode=700", "--mount", f"type=volume,src={volume},dst=/workspace", "--env", "XDG_CACHE_HOME=" + ("/workspace/compiler-cache" if cache_location == "workspace" else "/home/runner/.cache"), "--env", "HTTP_PROXY=", "--env", "HTTPS_PROXY=", "--env", "ALL_PROXY=", IMAGE)
        if create.returncode:
            raise RuntimeError(create.stderr)
        inspect = json.loads(docker("inspect", container).stdout)[0]
        result["inspection"] = {"user": inspect["Config"]["User"], "host_config": {k:inspect["HostConfig"][k] for k in ["ReadonlyRootfs", "NetworkMode", "CapDrop", "SecurityOpt", "Privileged", "PidMode", "IpcMode", "Devices", "Memory", "NanoCpus", "PidsLimit", "Tmpfs", "Ulimits"]}, "mounts": inspect["Mounts"], "networks": inspect["NetworkSettings"]["Networks"]}
        assert inspect["HostConfig"]["ReadonlyRootfs"] and inspect["HostConfig"]["NetworkMode"] == "none"
        assert docker("start", container).returncode == 0
        assert docker("cp", str(ROOT / "audit/sitecustomize.py"), container + ":/workspace/sitecustomize.py").returncode == 0
        if trace_compiler:
            assert docker("cp", str(ROOT / "node-audit.cjs"), container + ":/workspace/node-audit.cjs").returncode == 0
        if mode == "provenance":
            assert docker("cp", str(ROOT / "provenance.py"), container + ":/workspace/provenance.py").returncode == 0
        monitor = threading.Thread(target=guard, daemon=True)
        monitor.start()
        if mode == "timeout-control":
            execute("timeout", "echo TIMEOUT-CONTROL-STARTED; sleep 20", timeout=2)
            result["timeout_removed"] = docker("inspect", container).returncode != 0
            return result
        setup = f"mkdir -p /workspace/out; cp -r /opt/fixtures/{hh} /workspace/project; chmod -R u+w /workspace/project; mkdir -p $XDG_CACHE_HOME"
        if cache:
            setup += "; cp -r /opt/compiler-cache $XDG_CACHE_HOME/hardhat-nodejs; chmod -R u+w $XDG_CACHE_HOME/hardhat-nodejs"
        if variant == "fixed":
            setup += "; cp /workspace/project/variants/fixed/Escrow.sol /workspace/project/contracts/Escrow.sol"
        assert execute("setup", setup) == 0
        execute("isolation", "id; cat /proc/self/status | sed -n '/CapEff:/p;/NoNewPrivs:/p;/Seccomp:/p'; awk '$2 == \"/home/runner\" || $2 == \"/tmp\" || $2 == \"/workspace\" || $2 == \"/\" {print $2,$3,$4}' /proc/mounts; node -e 'console.log(require(\"os\").networkInterfaces())'; cat /proc/net/route; if echo denied > /rootfs-write-probe; then exit 10; fi; touch /workspace/out/write-ok /tmp/write-ok $HOME/write-ok; if touch /opt/venv/runner-write; then exit 11; fi; true")
        execute("offline-request", "node -e 'const r=require(\"https\").get(\"https://registry.npmjs.org/hardhat\",()=>process.exit(10));r.setTimeout(3000,()=>{r.destroy();process.exit(0)});r.on(\"error\",()=>process.exit(0));setTimeout(()=>process.exit(0),4000)'", timeout=10)
        project = "cd /workspace/project; "
        snapshot = "find artifacts -type f -exec sha256sum {} \\; | sort"
        if mode in ["driven", "driven-default"]:
            flags = " --skip-clean" if mode == "driven" else ""
            execute("slither", project + "/opt/venv/bin/slither . --npx-disable" + flags + " --json /workspace/out/slither.json")
        else:
            if mode != "missing-build-info":
                code = execute("compile", project + "./node_modules/.bin/hardhat compile")
                execute("artifacts", project + "find artifacts -type f; " + snapshot + "; find $XDG_CACHE_HOME/hardhat-nodejs -type f -printf '%P %m %s\\n'")
                if code:
                    return result
            if mode in ["compile-scan", "missing-build-info"]:
                execute("before", project + snapshot + " > /workspace/out/artifacts-before.txt") if mode != "missing-build-info" else None
                execute("slither", project + "/opt/venv/bin/slither . --npx-disable --hardhat-ignore-compile --json /workspace/out/slither.json")
                execute("after", project + snapshot + " > /workspace/out/artifacts-after.txt") if mode != "missing-build-info" else None
            if mode == "test":
                execute("tests", project + "./node_modules/.bin/hardhat test")
            if mode == "provenance":
                execute("provenance", "cp /opt/compiler-cache.sha256 /workspace/out/pristine-cache.sha256; cp /opt/compiler-cache/compilers-v3/linux-amd64/list.json /workspace/out/linux-amd64-list.json; cp /opt/compiler-cache/compilers-v3/wasm/list.json /workspace/out/wasm-list.json; sha256sum -c /opt/compiler-cache.sha256; python3 /workspace/provenance.py > /workspace/out/toolchain-provenance.json; cat /workspace/out/toolchain-provenance.json")
        execute("versions", "node --version; python3 --version; /opt/venv/bin/python -c 'import importlib.metadata as m; print({k:m.version(k) for k in [\"slither-analyzer\",\"crytic-compile\",\"solc-select\"]})'; find $HOME -path '*solc-select*' -print; cat /opt/cache-preparation.txt; du -sb /opt/compiler-cache; stat -c '%u %g %a %n' /opt/venv/bin/slither /opt/compiler-cache; find $XDG_CACHE_HOME/hardhat-nodejs -name 'solc-linux*' -type f -exec {} --version \\;")
    except Exception as error:
        result["error"] = str(error)
    finally:
        stop.set()
        if 'monitor' in locals():
            monitor.join(timeout=5)
        destination = RAW / name
        destination.mkdir(exist_ok=True)
        docker("cp", container + ":/workspace/out/.", str(destination))
        docker("rm", "-f", container)
        result["container_removed"] = docker("inspect", container).returncode != 0
        docker("volume", "rm", volume)
        result["seconds"] = round(time.monotonic()-started, 3)
        result["storage_samples"] = storage
        (ROOT / "evidence" / (name + ".json")).write_text(json.dumps(result, indent=2)+"\n")
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("name")
    parser.add_argument("--hh", default="hh3")
    parser.add_argument("--variant", default="default")
    parser.add_argument("--mode", default="compile-scan")
    parser.add_argument("--empty-cache", action="store_true")
    parser.add_argument("--cache-location", choices=["workspace", "home"], default="workspace")
    parser.add_argument("--trace-compiler", action="store_true")
    args = parser.parse_args()
    result = trial(args.name, args.hh, args.variant, args.mode, not args.empty_cache, cache_location=args.cache_location, trace_compiler=args.trace_compiler)
    print(json.dumps({k:v for k,v in result.items() if k not in ["inspection", "storage_samples"]}, indent=2))
