// Serves the landing page. Add API routes here as HifdhHabit grows.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const page = fs.readFileSync(path.join(__dirname, "index.html"));
const port = process.env.PORT || 3000;

const send = (req, res, status, type, body) => {
  res.writeHead(status, {
    "Content-Type": `${type}; charset=utf-8`,
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
};

const server = http.createServer((req, res) => {
  const route = req.url.split("?")[0];
  if (req.method !== "GET" && req.method !== "HEAD") return send(req, res, 405, "text/plain", "Method not allowed");
  if (route === "/" || route === "/index.html") return send(req, res, 200, "text/html", page);
  if (route === "/healthz") return send(req, res, 200, "text/plain", "ok");
  send(req, res, 404, "text/plain", "Not found");
});

server.listen(port, "0.0.0.0", () => console.log(`HifdhHabit is running on port ${port}`));

// Render sends SIGTERM when it replaces the server with a new version
process.on("SIGTERM", () => server.close(() => process.exit(0)));
