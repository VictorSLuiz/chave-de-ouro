"use strict";

const path = require("node:path");
const { createApp } = require("./src/app");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "0.0.0.0";

const server = createApp({
  storageFile: path.join(__dirname, "data", "messages.json"),
  publicDir: path.join(__dirname, "public"),
});

server.listen(PORT, HOST, () => {
  const displayHost = HOST === "0.0.0.0" ? "localhost" : HOST;
  console.log(`Chave de Ouro rodando em http://${displayHost}:${PORT}`);
});
