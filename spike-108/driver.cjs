// Runs inside the worker's control network; talks only to the socket proxy.
const D = "http://run-docker-proxy:2375";
const call = async (m, p, b) => {
  const r = await fetch(D + p, {
    method: m,
    headers: { "content-type": "application/json" },
    body: b ? JSON.stringify(b) : undefined,
  });
  const t = await r.text();
  if (r.status >= 400) throw new Error(`${m} ${p} ${r.status} ${t}`);
  try {
    return JSON.parse(t);
  } catch {
    return t;
  }
};
const probe = `
const net=require("net"),dns=require("dns").promises;
const T=JSON.parse(process.env.TARGETS);
(async()=>{for(const [label,h,p] of T){let ip=h,res;
 try{ip=(await dns.lookup(h)).address}catch(e){console.log([label,h+":"+p,"NO DNS ("+e.code+")"].join(" | "));continue}
 res=await new Promise(r=>{const s=net.connect({host:ip,port:p});const t=setTimeout(()=>{s.destroy();r("blocked (timeout)")},3000);
  s.on("connect",()=>{clearTimeout(t);s.destroy();r("REACHABLE")});s.on("error",e=>{clearTimeout(t);r("blocked ("+e.code+")")})});
 console.log([label,h+":"+p,res].join(" | "))}})()`;
(async () => {
  const id = Date.now().toString(36),
    netName = "sp08-" + id;
  let c;
  await call("POST", "/networks/create", {
    Name: netName,
    Driver: "bridge",
    Labels: { sp08: "1" },
  });
  const n = await call("GET", "/networks/" + netName);
  const gw = n.IPAM.Config[0].Gateway;
  const extra = JSON.parse(process.env.EXTRA);
  const ports = [
    ["compose postgres (published)", Number(process.env.PG)],
    ...(process.env.PG === "5432" ? [] : [["other postgres on host", 5432]]),
    ["api (published)", 3001],
    ["web (published)", 3000],
    ["hardhat-node (unpublished)", 8545],
    ["docker tcp api", 2375],
  ];
  const T = [
    ["internet npm", "registry.npmjs.org", 443],
    ["internet solc", "binaries.soliditylang.org", 443],
  ];
  for (const [l, p] of ports) {
    T.push([l + " via bridge gateway", gw, p]);
    T.push([l + " via host LAN ip", process.env.LAN, p]);
    T.push([l + " via host.docker.internal", "host.docker.internal", p]);
  }
  T.push(["control: listener on all host interfaces", gw, Number(process.env.CTRL)]);
  T.push(["control: listener via host LAN ip", process.env.LAN, Number(process.env.CTRL)]);
  T.push(...extra, ["cloud metadata", "169.254.169.254", 80]);
  try {
    c = await call("POST", "/containers/create?name=sp08-" + id, {
      Image: process.env.IMG,
      User: "10001:10001",
      Entrypoint: ["sleep"],
      Cmd: ["300"],
      Env: ["HOME=/tmp"],
      Labels: { sp08: "1" },
      HostConfig: {
        Privileged: false,
        ReadonlyRootfs: true,
        CapDrop: ["ALL"],
        SecurityOpt: ["no-new-privileges:true"],
        NetworkMode: netName,
        IpcMode: "private",
        Memory: 536870912,
        PidsLimit: 256,
        Tmpfs: { "/tmp": "rw,noexec,nosuid,nodev,size=16777216" },
      },
    });
    await call("POST", `/containers/${c.Id}/start`);
    const run = async (title) => {
      console.log("## " + title);
      const e = await call("POST", `/containers/${c.Id}/exec`, {
        AttachStdout: true,
        AttachStderr: true,
        Tty: true,
        Env: ["TARGETS=" + JSON.stringify(T)],
        Cmd: ["node", "-e", probe],
      });
      const r = await fetch(`${D}/exec/${e.Id}/start`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ Detach: false, Tty: true }),
      });
      console.log((await r.text()).replace(/\r/g, ""));
    };
    console.log("gateway", gw);
    await run("BUILD (bridge attached)");
    await call("POST", `/networks/${netName}/disconnect`, { Container: c.Id, Force: true });
    await run("TEST ONWARD (network disconnected)");
  } finally {
    if (c)
      await call("DELETE", `/containers/${c.Id}?force=true&v=true`).catch((e) =>
        console.log(String(e)),
      );
    await call("DELETE", "/networks/" + netName).catch((e) => console.log(String(e)));
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
