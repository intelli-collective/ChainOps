"""Real amd64 runner checks. Only trusted repository fixtures; no host bind mounts/network."""
import io
import json
import pathlib
import subprocess
import sys
import tarfile
import uuid

ROOT = pathlib.Path(__file__).resolve().parents[3]
FIXTURE = ROOT / "apps/api/test/fixtures/chainvault"


def run(*args, expected=(0,), data=None):
    result = subprocess.run(args, input=data, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    text = result.stdout.decode("utf-8", errors="replace")
    if result.returncode not in expected:
        raise RuntimeError(f"Command failed ({result.returncode}): {args[0]}\n{text}")
    return result.returncode, text


def main(image):
    suffix = str(uuid.uuid4())
    container, volume = f"chainops-runner-smoke-{suffix}", f"chainops-runner-workspace-{suffix}"

    def execute(*args, cwd="/workspace", expected=(0,), data=None):
        code, output = run("docker", "exec", "-i", "-w", cwd, container, *args, expected=expected, data=data)
        print(output, end="", flush=True)
        return code, output

    try:
        run("docker", "volume", "create", volume)
        run("docker", "run", "-d", "--name", container, "--network", "none", "--read-only",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true", "--cpus", "2",
            "--memory", "3g", "--memory-swap", "3g", "--pids-limit", "512",
            "--tmpfs", "/tmp:rw,noexec,nosuid,nodev,size=268435456,mode=1777",
            "--tmpfs", "/home/runner:rw,noexec,nosuid,nodev,size=268435456,uid=10001,gid=10001,mode=0700",
            "--mount", f"type=volume,source={volume},target=/workspace", image)
        execute("python3", "-c", """
import os,pathlib,shutil
assert os.getuid()==10001 and os.getgid()==10001
assert shutil.which('solc-select') is None
for path in ['/opt/chainops','/opt/venv','/opt/chainops/compiler-cache.sha256']:
 assert not os.access(path,os.W_OK), path
try:
 pathlib.Path('/forbidden-write').write_text('no')
except OSError:
 pass
else:
 raise AssertionError('root is writable')
pathlib.Path('/workspace/hh3').mkdir()
for path in ['/tmp/writable','/home/runner/writable','/workspace/writable']:
 pathlib.Path(path).write_text('yes')
"""
        )
        # Stream tracked fixture files as runner, preserving no host ownership or mounts.
        tracked = subprocess.check_output(["git", "ls-files", "-z", "--", str(FIXTURE.relative_to(ROOT))], cwd=ROOT).decode().split("\0")
        payload = io.BytesIO()
        with tarfile.open(fileobj=payload, mode="w") as archive:
            for filename in filter(None, tracked):
                source = ROOT / filename
                if source.name.startswith(".env"):
                    raise ValueError("Environment files are not test fixtures")
                archive.add(source, arcname=source.relative_to(FIXTURE).as_posix(), recursive=False)
        execute("tar", "--no-same-owner", "-xf", "-", "-C", "/workspace/hh3", data=payload.getvalue())
        execute("python3", "-c", """
import json,pathlib,shutil
p=pathlib.Path('/workspace/hh3')
(p/'node_modules').symlink_to('/opt/chainops/hh3/node_modules',target_is_directory=True)
h=pathlib.Path('/workspace/hh2'); h.mkdir()
shutil.copytree(p/'contracts',h/'contracts')
(h/'package.json').write_text(json.dumps({'private':True,'devDependencies':{'hardhat':'2.30.0'}}))
(h/'hardhat.config.cjs').write_text("module.exports = {solidity:'0.8.31'};")
(h/'node_modules').symlink_to('/opt/chainops/hh2/node_modules',target_is_directory=True)
"""
        )
        for version in ["hh3", "hh2"]:
            execute("chainops-stage", "node_modules/.bin/hardhat", "compile", "--force", cwd=f"/workspace/{version}")
            print(f"[AC-T-M1-013] {version} ChainVault compiled offline on read-only root", flush=True)

        # Exercise every curated native compiler plus one WASM compile through real HH3.
        execute("chainops-stage", "python3", "-c", """
import json,pathlib,subprocess
lock=json.loads(pathlib.Path('/opt/chainops/compilers.lock.json').read_text())
cases=[(v,False) for v in lock['versions']]+[('0.8.31',True)]
for i,(version,wasm) in enumerate(cases):
 p=pathlib.Path('/workspace/probes')/str(i); (p/'contracts').mkdir(parents=True)
 (p/'package.json').write_text(json.dumps({'type':'module','devDependencies':{'hardhat':'3.24.0'}}))
 (p/'node_modules').symlink_to('/opt/chainops/hh3/node_modules',target_is_directory=True)
 compiler={'version':version,'preferWasm':True} if wasm else version
 (p/'hardhat.config.js').write_text('export default '+json.dumps({'solidity':compiler})+';')
 (p/'contracts/Probe.sol').write_text('// SPDX-License-Identifier: Apache-2.0\\npragma solidity '+version+'; contract Probe {}')
 subprocess.run(['node_modules/.bin/hardhat','compile'],cwd=p,check=True)
 print('Curated compiler PASS',version,'wasm' if wasm else 'native',flush=True)
"""
        )
        _, before = execute("python3", "-c", "import hashlib,json,pathlib; print(json.dumps({str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in pathlib.Path('/workspace/hh3/artifacts').rglob('*') if p.is_file()},sort_keys=True))")
        execute("chainops-stage", "slither", ".", "--hardhat-ignore-compile", "--json", "/workspace/slither.json", cwd="/workspace/hh3", expected=(0, 255))
        _, after = execute("python3", "-c", "import hashlib,json,pathlib; print(json.dumps({str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in pathlib.Path('/workspace/hh3/artifacts').rglob('*') if p.is_file()},sort_keys=True))")
        if before != after:
            raise AssertionError("Slither changed compiled artifacts")
        execute("python3", "-c", """
import json,pathlib,shutil
result=json.loads(pathlib.Path('/workspace/slither.json').read_text())
assert result['success'] is True
assert any(d['check']=='reentrancy-eth' for d in result['results']['detectors'])
assert shutil.which('solc-select') is None
artifacts=pathlib.Path('/home/runner/.solc-select/artifacts')
assert not artifacts.exists() or not list(artifacts.iterdir())
"""
        )
        print("[AC-T-M1-013] Slither findings verified without recompilation or solc-select artifacts", flush=True)

        # The same verifier gates stage execution. A tampered copy cannot run its command.
        execute("chainops-stage", "true")
        execute("python3", "-c", """
import pathlib
p=next(pathlib.Path('/workspace/.cache').rglob('solc-linux-amd64-*'))
with p.open('ab') as output: output.write(b'tampered')
"""
        )
        code, _ = execute("chainops-verify-cache", "touch", "/workspace/should-not-exist", expected=(70,))
        assert code == 70
        execute("python3", "-c", "import pathlib; assert not pathlib.Path('/workspace/should-not-exist').exists()")
        execute("chainops-stage", "true")  # Fresh copy restores the pristine bytes.
        # Symlink poisoning fails verification, without following a workspace link.
        execute("python3", "-c", """
import pathlib
p=next(pathlib.Path('/workspace/.cache').rglob('solc-linux-amd64-*'))
p.unlink(); p.symlink_to('/etc/passwd')
"""
        )
        execute("chainops-verify-cache", "true", expected=(70,))
        execute("chainops-stage", "true")
        print("[AC-T-M1-013] tampered/symlinked cache refused; fresh per-stage copy restores it", flush=True)

        # $HOME outlives a stage: the cache check must not load Python modules an earlier one left there.
        execute("python3", "-c", """
import pathlib,site
p=pathlib.Path(site.getusersitepackages()); p.mkdir(parents=True)
(p/'usercustomize.py').write_text("open('/workspace/user-site-loaded','w').close()")
"""
        )
        execute("chainops-stage", "true")
        execute("chainops-verify-cache", "true")
        execute("sh", "-c", "test ! -e /workspace/user-site-loaded")
        print("[ADR-015 r2.5] user site-packages are not loaded by the cache check", flush=True)
    finally:
        run("docker", "rm", "-f", container, expected=(0, 1))
        run("docker", "volume", "rm", volume, expected=(0, 1))


if __name__ == "__main__":
    main(sys.argv[1])
