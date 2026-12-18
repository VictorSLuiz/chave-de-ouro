"use strict";

const crypto = require("node:crypto");

const REVEAL_TTL_MS = 5 * 60 * 1000; // 5 minutes

class RevealTokenStore {
  constructor() {
    this.tokens = new Map();
  }

  prune() {
    const now = Date.now();
    for (const [token, entry] of this.tokens.entries()) {
      if (entry.expiresAt <= now) this.tokens.delete(token);
    }
  }

  issue(id, plaintext) {
    this.prune();
    const token = crypto.randomBytes(24).toString("hex");
    this.tokens.set(token, {
      id,
      plaintext,
      expiresAt: Date.now() + REVEAL_TTL_MS,
    });
    return token;
  }

  get(token) {
    this.prune();
    return (token && this.tokens.get(token)) || null;
  }
}

module.exports = { RevealTokenStore };
