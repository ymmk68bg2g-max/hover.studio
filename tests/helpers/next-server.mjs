import { once } from "node:events";
import { createServer, get } from "node:http";
import { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import next from "next";

// Run the actual production build on an ephemeral loopback port. Host is
// varied only as an HTTP header, so even canonical URL tests stay local.
const hostname = "127.0.0.1";
const dir = fileURLToPath(new URL("../../", import.meta.url));
const app = next({ dir, dev: false, hostname });
const server = createServer(app.getRequestHandler());

before(async () => {
  await app.prepare();
  server.listen(0, hostname);
  await once(server, "listening");
});

after(async () => {
  if (server.listening) await new Promise(resolve => server.close(resolve));
  await app.close();
});

export function request(path, { headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = get({
      hostname, port: server.address().port, path,
      headers: { host: "byhover.studio", accept: "text/html", ...headers },
    }, res => {
      const chunks = [];
      res.on("data", chunk => chunks.push(chunk));
      res.on("error", reject);
      res.on("end", () => resolve(new Response(Buffer.concat(chunks), {
        status: res.statusCode, headers: res.headers,
      })));
    });
    req.on("error", reject);
    req.setTimeout(15000, () => req.destroy(new Error("Timeout loading " + path)));
  });
}
