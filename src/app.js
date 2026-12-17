"use strict";

const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");

const { MessageStore } = require("./models/storage");
const { MessageModel } = require("./models/messages");
const { RevealTokenStore } = require("./models/revealTokens");
const { pagesController } = require("./controllers/pagesController");
const { apiController } = require("./controllers/apiController");

const ID = "([A-Za-z0-9]+)";

function staticFile(publicDir, name, contentType) {
  return (req, res) => {
    res.writeHead(200, {
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff",
    });
    res.end(fs.readFileSync(path.join(publicDir, name)));
  };
}

function createApp(options = {}) {
  const storageFile =
    options.storageFile || path.join(process.cwd(), "data", "messages.json");
  const publicDir = options.publicDir || path.join(__dirname, "..", "public");

  const messages = new MessageModel(new MessageStore(storageFile));
  const deps = { messages, tokens: new RevealTokenStore() };
  const pages = pagesController(deps);
  const api = apiController(deps);

  const routes = [
    [
      "GET",
      /^\/styles\.css$/,
      staticFile(publicDir, "styles.css", "text/css; charset=utf-8"),
    ],
    [
      "GET",
      /^\/app\.js$/,
      staticFile(publicDir, "app.js", "application/javascript; charset=utf-8"),
    ],
    [
      "GET",
      /^\/favicon\.ico$/,
      (req, res) => {
        res.writeHead(204);
        res.end();
      },
    ],

    ["GET", /^\/api\/messages$/, api.list],
    ["POST", /^\/api\/messages$/, api.create],
    ["GET", new RegExp(`^/api/messages/${ID}$`), api.show],
    ["POST", new RegExp(`^/api/messages/${ID}/decrypt$`), api.decrypt],

    ["GET", /^\/$/, pages.home],
    ["GET", /^\/sobre$/, pages.about],
    ["GET", /^\/novo$/, pages.newForm],
    ["POST", /^\/novo$/, pages.create],
    ["GET", new RegExp(`^/${ID}/senha$`), pages.passwordForm],
    ["POST", new RegExp(`^/${ID}/senha$`), pages.unlock],
    ["GET", new RegExp(`^/${ID}/texto$`), pages.revealed],
    ["GET", new RegExp(`^/${ID}$`), pages.show],
  ];

  return http.createServer(async (req, res) => {
    try {
      const { pathname } = new URL(req.url || "/", "http://localhost");
      const method = (req.method || "GET").toUpperCase();

      for (const [routeMethod, pattern, handler] of routes) {
        const match = routeMethod === method && pathname.match(pattern);
        if (match) return await handler(req, res, match.slice(1));
      }
      pages.notFound(req, res);
    } catch (err) {
      pages.error(res, (err && err.statusCode) || 500);
    }
  });
}

module.exports = { createApp };
