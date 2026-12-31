const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { sequelize, User, TeacherProfile } = require('../models');
const Logger = require('../config/logger');
const v = require('../utils/validation');
const {
  validationFailed,
  handleDuplicate,
  toUserData,
} = require('../utils/responses');
const { createAccessToken, setRefreshCookie } = require('../utils/tokens');

router.post('/register', async (req, res, next) => {
  const { full_name, email, password, role, phone, age } = req.body || {};

  const errors = v.collectErrors({
    full_name: v.checkFullName(full_name),
    email: v.checkEmail(email),
    password: v.checkPassword(password),
    // "admin" can never be chosen at sign-up
    role: ['student', 'teacher'].includes(role)
      ? null
      : 'Role must be student or teacher.',
    phone: v.checkPhone(phone),
    age: v.checkAge(age),
  });
  if (Object.keys(errors).length) return validationFailed(res, errors);

  try {
    const normalizedEmail = email.trim().toLowerCase();

    if (await User.findOne({ where: { email: normalizedEmail } })) {
      return validationFailed(res, { email: 'This email is already used.' });
    }
    if (phone && (await User.findOne({ where: { phone } }))) {
      return validationFailed(res, { phone: 'This phone is already used.' });
    }

    const password_hash = await bcrypt.hash(password, 12);

    const user = await sequelize.transaction(async (transaction) => {
      const created = await User.create(
        {
          full_name: full_name.trim(),
          email: normalizedEmail,
          password_hash,
          role,
          phone: phone || null,
          age: v.isEmpty(age) ? null : age,
        },
        { transaction },
      );
      if (role === 'teacher') {
        await TeacherProfile.create({ user_id: created.id }, { transaction });
      }
      return created;
    });

    await setRefreshCookie(res, user);
    Logger.info(`User registered: ${user.id} (${user.role})`);

    return res.status(201).json({
      success: true,
      message: 'User created successfully.',
      token: createAccessToken(user),
      user_data: toUserData(user),
    });
  } catch (err) {
    return handleDuplicate(err, res, next);
  }
});

module.exports = router;
