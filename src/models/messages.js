"use strict";

const { generateId, encryptText, decryptText } = require("./crypto");

class MessageModel {
  constructor(store) {
    this.store = store;
  }

  list() {
    return this.store.list();
  }

  find(id) {
    return this.store.findById(id);
  }

  create(texto, senha) {
    const encrypted = encryptText(texto, senha);
    let id = generateId();
    while (this.store.findById(id)) {
      id = generateId();
    }
    return this.store.save({ id, ...encrypted });
  }

  decrypt(record, senha) {
    return decryptText(record, senha);
  }
}

module.exports = { MessageModel };
