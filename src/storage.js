'use strict';

const fs = require('node:fs');
const path = require('node:path');

/**
 * File-backed JSON store for encrypted messages.
 * Stores only ciphertext and public cryptographic metadata (salt, iv, authTag),
 * never plaintext or passwords.
 */
class MessageStore {
  /**
   * @param {string} filePath
   */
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
      fs.writeFileSync(this.filePath, '[]', 'utf8');
    }
  }

  /**
   * Reads all stored encrypted entries ordered from newest to oldest.
   * @returns {Array<{ id: string, ciphertext: string, salt: string, iv: string, authTag: string, createdAt: string }>}
   */
  list() {
    this.ensureStorageFile();
    const raw = fs.readFileSync(this.filePath, 'utf8');
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * Finds a single encrypted entry by its short ID.
   * @param {string} id
   * @returns {{ id: string, ciphertext: string, salt: string, iv: string, authTag: string, createdAt: string } | null}
   */
  findById(id) {
    if (!id) return null;
    const entries = this.list();
    return entries.find((entry) => entry.id === id) || null;
  }

  /**
   * Saves a new encrypted entry to the top of the store.
   * @param {{ id: string, ciphertext: string, salt: string, iv: string, authTag: string }} entry
   * @returns {{ id: string, ciphertext: string, salt: string, iv: string, authTag: string, createdAt: string }}
   */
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
    fs.writeFileSync(this.filePath, JSON.stringify(entries, null, 2), 'utf8');
    return record;
  }
}

module.exports = {
  MessageStore,
};
