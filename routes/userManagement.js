const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { sequelize, User, TeacherProfile, RefreshToken } = require('../models');
const { auth } = require('../middleware/auth');
const v = require('../utils/validation');
const {
  fail,
  validationFailed,
  handleDuplicate,
  toUserData,
} = require('../utils/responses');
const { setRefreshCookie } = require('../utils/tokens');
const {
  AVATAR_URL,
  uploadAvatar,
  detectExtension,
  saveAvatar,
  deleteAvatar,
} = require('../utils/avatar');

// Extra "teacher_profile" field, present only for teachers
const teacherData = async (user) => {
  if (user.role !== 'teacher') return {};
  const profile = await TeacherProfile.findOne({
    where: { user_id: user.id },
  });
  return {
    teacher_profile: {
      bio: profile?.bio ?? null,
      avatar_url: profile?.avatar_path
        ? `${AVATAR_URL}/${profile.avatar_path}`
        : null,
    },
  };
};

const teachersOnly = (req, res, next) =>
  req.user.role === 'teacher'
    ? next()
    : fail(res, 403, 'Only teachers have a public profile.');

// Get own profile
router.get('/profile', auth, async (req, res, next) => {
  try {
    return res.status(200).json({
      success: true,
      user_data: toUserData(req.user),
      ...(await teacherData(req.user)),
      // Filled in when the library and cart are built
      purchases: [],
      cart_count: 0,
    });
  } catch (err) {
    next(err);
  }
});

// Update own profile
router.put('/profile', auth, async (req, res, next) => {
  const { full_name, phone, age, password, current_password, bio } =
    req.body || {};
  const has = (value) => value !== undefined;

  if (![full_name, phone, age, password, bio].some(has)) {
    return validationFailed(res, {
      body: 'Send at least one of: full_name, phone, age, password, bio.',
    });
  }
  if (has(bio) && req.user.role !== 'teacher') {
    return fail(res, 403, 'Only teachers have a bio.');
  }

  const errors = v.collectErrors({
    full_name: has(full_name) ? v.checkFullName(full_name) : null,
    phone: v.checkPhone(phone),
    age: v.checkAge(age),
    bio: v.checkBio(bio),
    password: has(password) ? v.checkPassword(password) : null,
  });
  if (Object.keys(errors).length) return validationFailed(res, errors);

  try {
    const { user } = req;
    const changes = {};
    if (has(full_name)) changes.full_name = full_name.trim();
    if (has(age)) changes.age = v.isEmpty(age) ? null : age;
    if (has(phone)) {
      changes.phone = phone || null;
      const owner = phone && (await User.findOne({ where: { phone } }));
      if (owner && String(owner.id) !== String(user.id)) {
        return validationFailed(res, { phone: 'This phone is already used.' });
      }
    }

    if (has(password)) {
      const matches =
        typeof current_password === 'string' &&
        (await bcrypt.compare(current_password, user.password_hash));
      if (!matches) {
        return validationFailed(res, {
          current_password: 'Current password is incorrect.',
        });
      }
      changes.password_hash = await bcrypt.hash(password, 12);
    }

    await sequelize.transaction(async (transaction) => {
      await user.update(changes, { transaction });
      if (has(bio)) {
        await TeacherProfile.upsert(
          { user_id: user.id, bio: bio || null },
          { transaction },
        );
      }
      // A new password signs out every other session
      if (changes.password_hash) {
        await RefreshToken.update(
          { revoked_at: new Date() },
          { where: { user_id: user.id, revoked_at: null }, transaction },
        );
      }
    });
    if (changes.password_hash) await setRefreshCookie(res, user);

    return res.status(200).json({
      success: true,
      message: 'Profile updated successfully.',
      user_data: toUserData(user),
      ...(await teacherData(user)),
    });
  } catch (err) {
    return handleDuplicate(err, res, next);
  }
});

// Upload or replace the teacher's picture (multipart field "avatar")
router.put(
  '/profile/avatar',
  auth,
  teachersOnly,
  uploadAvatar,
  async (req, res, next) => {
    const extension = req.file && detectExtension(req.file.buffer);
    if (!extension) {
      return validationFailed(res, {
        avatar: 'Send a JPG, PNG or WEBP image.',
      });
    }

    let name;
    try {
      const [profile] = await TeacherProfile.findOrCreate({
        where: { user_id: req.user.id },
      });
      const oldName = profile.avatar_path;

      name = await saveAvatar(req.file.buffer, extension);
      await profile.update({ avatar_path: name });
      await deleteAvatar(oldName);

      return res.status(200).json({
        success: true,
        message: 'Avatar updated successfully.',
        ...(await teacherData(req.user)),
      });
    } catch (err) {
      await deleteAvatar(name);
      next(err);
    }
  },
);

module.exports = router;
