// Serves the landing page. Add API routes here as HifdhHabit grows.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const page = fs.readFileSync(path.join(__dirname, "index.html"));
const images = Object.fromEntries(["logo.png", "favicon.png", "apple-touch-icon.png"]
  .map(name => [`/${name}`, fs.readFileSync(path.join(__dirname, name))]));
const port = process.env.PORT || 3000;

const send = (req, res, status, type, body) => {
  res.writeHead(status, {
    "Content-Type": type,
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
};

const server = http.createServer((req, res) => {
  const route = req.url.split("?")[0];
  if (req.method !== "GET" && req.method !== "HEAD") return send(req, res, 405, "text/plain; charset=utf-8", "Method not allowed");
  if (route === "/" || route === "/index.html") return send(req, res, 200, "text/html; charset=utf-8", page);
  if (Object.hasOwn(images, route)) return send(req, res, 200, "image/png", images[route]);
  if (route === "/healthz") return send(req, res, 200, "text/plain; charset=utf-8", "ok");
  send(req, res, 404, "text/plain; charset=utf-8", "Not found");
});

server.listen(port, "0.0.0.0", () => console.log(`HifdhHabit is running on port ${port}`));

// Render sends SIGTERM when it replaces the server with a new version
process.on("SIGTERM", () => server.close(() => process.exit(0)));
