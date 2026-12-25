// A stand-in for GitHub in E2E runs only (#194). It answers the calls M1 makes and serves one
// repository built from the ChainVault fixture. Anything else is a 404 with a log line.
// The test picks the installation: the OAuth `code` is its ID, and the tokens carry it on, so
// each run links its own installation and repository.
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { URL } from "node:url";

/* global console */

const dir = new URL("../../../.e2e/", import.meta.url);
const read = (name) => readFileSync(new URL(name, dir));
const { fullName } = JSON.parse(read("github.json"));
const owner = fullName.split("/")[0];

function reply(response, status, body, headers = {}) {
  response.writeHead(status, { "content-type": "application/json", ...headers });
  response.end(body === undefined ? undefined : JSON.stringify(body));
}

createServer({ key: read("server.key"), cert: read("server.crt") }, (request, response) => {
  const host = (request.headers.host ?? "").split(":")[0];
  const { pathname } = new URL(request.url ?? "/", `https://${host}`);
  const route = `${request.method} ${host}${pathname}`;
  const bearer = Number(
    /^Bearer (?:user|installation)-(\d+)$/.exec(request.headers.authorization ?? "")?.[1],
  );
  const inPath = Number(/^\/app\/installations\/(\d+)/.exec(pathname)?.[1]);
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => {
    if (route === "POST github.com/login/oauth/access_token") {
      return reply(response, 200, { access_token: `user-${JSON.parse(body).code}` });
    }
    if (route === "GET api.github.com/user/installations") {
      return reply(response, 200, {
        installations: [
          { id: bearer, account: { login: owner }, repository_selection: "selected" },
        ],
      });
    }
    if (route === `GET api.github.com/app/installations/${inPath}`) {
      return reply(response, 200, {
        html_url: `https://github.com/settings/installations/${inPath}`,
        suspended_at: null,
      });
    }
    if (route === `POST api.github.com/app/installations/${inPath}/access_tokens`) {
      const expiresAt = new Date(Date.now() + 3_600_000).toISOString();
      return reply(response, 201, { token: `installation-${inPath}`, expires_at: expiresAt });
    }
    if (route === "DELETE api.github.com/installation/token") return reply(response, 204);
    if (route === "GET api.github.com/installation/repositories") {
      return reply(response, 200, {
        total_count: 1,
        repositories: [{ id: bearer, full_name: fullName, default_branch: "main" }],
      });
    }
    if (route === `GET api.github.com/repos/${fullName}/branches/main`) {
      return reply(response, 200, { name: "main", commit: { sha: "f".repeat(40) } });
    }
    const tarball = `GET api.github.com/repos/${fullName}/tarball/`;
    if (route.startsWith(tarball)) {
      const location = `https://codeload.github.com/source/${route.slice(tarball.length)}`;
      return reply(response, 302, undefined, { location });
    }
    if (route.startsWith("GET codeload.github.com/source/")) {
      response.writeHead(200, { "content-type": "application/gzip" });
      return response.end(read("source.tar.gz"));
    }
    console.log(`fake-github: no answer for ${route}`);
    return reply(response, 404, { message: "Not Found" });
  });
}).listen(443, () => console.log("fake-github: listening"));
