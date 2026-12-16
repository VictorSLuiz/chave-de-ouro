'use strict';

const crypto = require('node:crypto');

const ID_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const ID_LENGTH = 11;
const SALT_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const SCRYPT_PARAMS = { N: 16384, r: 8, p: 1 };

/**
 * Generates a URL-safe random alphanumeric ID (11 characters, matching wireframes like "2PuFyjAs7JA").
 * @param {number} [length=11]
 * @returns {string}
 */
function generateId(length = ID_LENGTH) {
  const bytes = crypto.randomBytes(length);
  let id = '';
  for (let i = 0; i < length; i += 1) {
    id += ID_ALPHABET[bytes[i] % ID_ALPHABET.length];
  }
  return id;
}

/**
 * Derives a 256-bit symmetric key from a password and salt using scrypt.
 * @param {string} password
 * @param {Buffer} salt
 * @returns {Buffer}
 */
function deriveKey(password, salt) {
  return crypto.scryptSync(password, salt, KEY_BYTES, SCRYPT_PARAMS);
}

/**
 * Encrypts plaintext using AES-256-GCM with a key derived from the given password.
 * @param {string} plaintext
 * @param {string} password
 * @returns {{ ciphertext: string, salt: string, iv: string, authTag: string }}
 */
function encryptText(plaintext, password) {
  if (typeof plaintext !== 'string' || plaintext.length === 0) {
    throw new Error('O texto legível não pode estar vazio.');
  }
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('A senha não pode estar vazia.');
  }

  const salt = crypto.randomBytes(SALT_BYTES);
  const iv = crypto.randomBytes(IV_BYTES);
  const key = deriveKey(password, salt);

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return {
    ciphertext: encrypted.toString('hex'),
    salt: salt.toString('hex'),
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
  };
}

/**
 * Decrypts an encrypted payload using AES-256-GCM and verifies authenticity.
 * Throws if the password is wrong or the payload was tampered with.
 * @param {{ ciphertext: string, salt: string, iv: string, authTag: string }} payload
 * @param {string} password
 * @returns {string}
 */
function decryptText(payload, password) {
  if (!payload || !payload.ciphertext || !payload.salt || !payload.iv || !payload.authTag) {
    throw new Error('Dados cifrados inválidos.');
  }
  if (typeof password !== 'string' || password.length === 0) {
    throw new Error('A senha não pode estar vazia.');
  }

  const salt = Buffer.from(payload.salt, 'hex');
  const iv = Buffer.from(payload.iv, 'hex');
  const authTag = Buffer.from(payload.authTag, 'hex');
  const encrypted = Buffer.from(payload.ciphertext, 'hex');
  const key = deriveKey(password, salt);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString('utf8');
}

module.exports = {
  generateId,
  encryptText,
  decryptText,
};
