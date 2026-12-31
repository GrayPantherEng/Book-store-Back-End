const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^\+?\d{7,19}$/;

const isEmpty = (value) =>
  value === undefined || value === null || value === '';

const checkFullName = (value) =>
  typeof value === 'string' &&
  value.trim().length >= 2 &&
  value.trim().length <= 150
    ? null
    : 'Full name must be 2 to 150 characters.';

const checkEmail = (value) =>
  typeof value === 'string' &&
  value.trim().length <= 150 &&
  EMAIL_REGEX.test(value.trim())
    ? null
    : 'Invalid email format.';

// bcrypt ignores everything after 72 bytes, so longer passwords are refused
const checkPassword = (value) =>
  typeof value === 'string' &&
  value.length >= 8 &&
  Buffer.byteLength(value) <= 72 &&
  /\p{L}/u.test(value) &&
  /\d/.test(value)
    ? null
    : 'Password must be 8 to 72 characters and contain letters and numbers.';

const checkPhone = (value) =>
  isEmpty(value) || (typeof value === 'string' && PHONE_REGEX.test(value))
    ? null
    : 'Phone must be 7 to 19 digits, optionally starting with +.';

const checkAge = (value) =>
  isEmpty(value) || (Number.isInteger(value) && value >= 5 && value <= 120)
    ? null
    : 'Age must be a whole number from 5 to 120.';

const checkBio = (value) =>
  isEmpty(value) || (typeof value === 'string' && value.length <= 2000)
    ? null
    : 'Bio must be text of 2000 characters or less.';

// Returns only the failed fields, e.g. { email: 'Invalid email format.' }
const collectErrors = (checks) =>
  Object.fromEntries(Object.entries(checks).filter(([, message]) => message));

module.exports = {
  isEmpty,
  checkFullName,
  checkEmail,
  checkPassword,
  checkPhone,
  checkAge,
  checkBio,
  collectErrors,
};
