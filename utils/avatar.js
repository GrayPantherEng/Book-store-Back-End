const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const Logger = require('../config/logger');

// Avatars are public. Book files must never be stored here.
const AVATAR_DIR = path.join(__dirname, '../uploads/avatars');
const AVATAR_URL = '/api/uploads/avatars';
const MAX_BYTES = 2 * 1024 * 1024;

const uploadAvatar = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_BYTES, files: 1, fields: 0 },
}).single('avatar');

// The file name and MIME type sent by the client can be faked,
// so the type is read from the first bytes of the file
const detectExtension = (buffer) => {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) {
    return 'jpg';
  }
  if (buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a')
    return 'png';
  if (
    buffer.subarray(0, 4).toString() === 'RIFF' &&
    buffer.subarray(8, 12).toString() === 'WEBP'
  ) {
    return 'webp';
  }
  return null;
};

const saveAvatar = async (buffer, extension) => {
  const name = `${crypto.randomUUID()}.${extension}`;
  await fs.mkdir(AVATAR_DIR, { recursive: true });
  await fs.writeFile(path.join(AVATAR_DIR, name), buffer);
  return name;
};

const deleteAvatar = async (name) => {
  if (!name) return;
  try {
    await fs.unlink(path.join(AVATAR_DIR, path.basename(name)));
  } catch (err) {
    if (err.code !== 'ENOENT') {
      Logger.warn(`Could not delete avatar: ${err.message}`);
    }
  }
};

module.exports = {
  AVATAR_DIR,
  AVATAR_URL,
  uploadAvatar,
  detectExtension,
  saveAvatar,
  deleteAvatar,
};
