const { UniqueConstraintError } = require('sequelize');

const fail = (res, status, message, errors) =>
  res
    .status(status)
    .json({ success: false, message, ...(errors && { errors }) });

const validationFailed = (res, errors) =>
  fail(res, 422, 'Validation failed.', errors);

// Two requests can pass the "already used?" check at the same time,
// so the database constraint is the final guard
const handleDuplicate = (err, res, next) => {
  if (!(err instanceof UniqueConstraintError)) return next(err);
  const field = err.errors[0]?.path?.includes('phone') ? 'phone' : 'email';
  return validationFailed(res, { [field]: `This ${field} is already used.` });
};

// Never return the model itself: it contains password_hash
const toUserData = (user) => ({
  id: Number(user.id),
  full_name: user.full_name,
  email: user.email,
  phone: user.phone,
  age: user.age,
  role: user.role,
  is_active: user.is_active,
  created_at: user.created_at,
});

module.exports = { fail, validationFailed, handleDuplicate, toUserData };
