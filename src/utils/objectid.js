const crypto = require('crypto');

let index = crypto.randomBytes(3).readUIntBE(0, 3);

/**
 * Generates a standard 24-character hexadecimal MongoDB ObjectId.
 * - 4-byte timestamp (8 hex chars)
 * - 5-byte random value (10 hex chars)
 * - 3-byte incrementing counter (6 hex chars)
 * @returns {string} 24-character hex string
 */
function generateObjectId() {
  const time = Math.floor(Date.now() / 1000).toString(16).padStart(8, '0');
  const random = crypto.randomBytes(5).toString('hex');
  index = (index + 1) % 0xffffff;
  const counter = index.toString(16).padStart(6, '0');
  return time + random + counter;
}

module.exports = generateObjectId;
