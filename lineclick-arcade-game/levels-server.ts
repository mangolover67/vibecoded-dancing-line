import fs from "node:fs";
import path from "node:path";
import type { Plugin } from "vite";

export function levelsServer(): Plugin {
  return {
    name: "levels-server",
    configureServer(server) {
      const dir = path.resolve(server.config.root, "levels");
      fs.mkdirSync(dir, { recursive: true });

      server.middlewares.use("/api/levels", (req, res) => {
        const send = (data: unknown, status = 200) => {
          res.statusCode = status;
          res.setHeader("Content-Type", "application/json");
          res.end(JSON.stringify(data));
        };
        const name = (req.url ?? "/").split("?")[0].slice(1);

        // GET /api/levels lists all levels
        if (!name && req.method === "GET") {
          return send(fs.readdirSync(dir)
            .filter(f => f.endsWith(".json"))
            .map(f => f.slice(0, -5)));
        }
        if (!/^[A-Za-z0-9_-]+$/.test(name)) return send({ error: "bad name" }, 400);
        const file = path.join(dir, `${name}.json`);

        if (req.method === "POST") {
          let body = "";
          req.setEncoding("utf8");
          req.on("data", chunk => (body += chunk));
          req.on("end", () => {
            try {
              fs.writeFileSync(file, JSON.stringify(JSON.parse(body)));
              send({ ok: true });
            } catch {
              send({ error: "save failed" }, 400);
            }
          });
          return;
        }
        if (!fs.existsSync(file)) return send({ error: "not found" }, 404);
        send(JSON.parse(fs.readFileSync(file, "utf8")));
      });
    },
  };
}