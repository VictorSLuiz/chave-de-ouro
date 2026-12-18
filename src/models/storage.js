"use strict";

const fs = require("node:fs");
const path = require("node:path");

class MessageStore {
  constructor(filePath) {
    this.filePath = filePath;
    this.ensureStorageFile();
  }

  ensureStorageFile() {
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, "[]", "utf8");
    }
  }

  list() {
    this.ensureStorageFile();
    const raw = fs.readFileSync(this.filePath, "utf8");
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  findById(id) {
    if (!id) return null;
    const entries = this.list();
    return entries.find((entry) => entry.id === id) || null;
  }

  save(entry) {
    const entries = this.list();
    const record = {
      id: entry.id,
      ciphertext: entry.ciphertext,
      salt: entry.salt,
      iv: entry.iv,
      authTag: entry.authTag,
      createdAt: new Date().toISOString(),
    };
    entries.unshift(record);
    fs.writeFileSync(this.filePath, JSON.stringify(entries, null, 2), "utf8");
    return record;
  }
}

module.exports = {
  MessageStore,
};
