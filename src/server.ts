import { createServer } from "node:http";
import { handleApi } from "./api.js";
import { handleDeviceApi } from "./device-api.js";

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 0 || port > 65535) {
  throw new Error("PORT must be an integer between 0 and 65535");
}

const server = createServer(async (request, response) => {
  if (request.method === "GET" && request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json; charset=utf-8" });
    response.end(JSON.stringify({ status: "ok" }));
    return;
  }
  if (await handleDeviceApi(request, response)) return;
  if (await handleApi(request, response)) return;
  response.writeHead(404, { "content-type": "application/json; charset=utf-8" });
  response.end(JSON.stringify({ error: "Not found" }));
});

server.listen(port, () => {
  const address = server.address();
  console.log(`Scaffold listening on http://localhost:${typeof address === "object" && address ? address.port : port}`);
});
