// Needs a migrated database (see .env). Creates its own users and removes them.
process.env.NODE_ENV = 'test';

const { test, before, after } = require('node:test');
const assert = require('node:assert');
const app = require('../server');
const { sequelize, User, TeacherProfile } = require('../models');
const { requireRole } = require('../middleware/auth');
const { deleteAvatar } = require('../utils/avatar');

const run = Date.now();
const email = `test-${run}@example.com`;
const teacherEmail = `teacher-${run}@example.com`;
let server;
let base;

before(async () => {
  server = app.listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  await User.destroy({ where: { email: [email, teacherEmail] } });
  server.close();
  await sequelize.close();
});

const call = async (method, path, { body, token, cookie } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(cookie && { Cookie: cookie }),
    },
    body: typeof body === 'string' ? body : body && JSON.stringify(body),
  });
  return {
    status: res.status,
    body: await res.json(),
    cookie: res.headers.get('set-cookie')?.split(';')[0],
    setCookie: res.headers.get('set-cookie'),
  };
};

const student = {
  full_name: 'Test Student',
  email,
  password: 'passw0rd123',
  role: 'student',
  age: 17,
};
let token;
let cookie;

test('register rejects the admin role and bad input', async () => {
  const res = await call('POST', '/auth/register', {
    body: { ...student, role: 'admin', password: 'short' },
  });
  assert.strictEqual(res.status, 422);
  assert.ok(res.body.errors.role);
  assert.ok(res.body.errors.password);
});

test('register creates a student', async () => {
  const res = await call('POST', '/auth/register', { body: student });
  assert.strictEqual(res.status, 201);
  assert.strictEqual(res.body.user_data.role, 'student');
  assert.strictEqual(typeof res.body.user_data.id, 'number');
  assert.strictEqual(res.body.user_data.password_hash, undefined);
  assert.match(res.setCookie, /HttpOnly/);
});

test('register refuses a used email, whatever its case', async () => {
  const res = await call('POST', '/auth/register', {
    body: { ...student, email: email.toUpperCase() },
  });
  assert.strictEqual(res.status, 422);
  assert.ok(res.body.errors.email);
});

test('register creates a teacher profile for teachers', async () => {
  const res = await call('POST', '/auth/register', {
    body: { ...student, email: teacherEmail, role: 'teacher' },
  });
  assert.strictEqual(res.status, 201);
  const profile = await TeacherProfile.findOne({
    where: { user_id: res.body.user_data.id },
  });
  assert.ok(profile);
});

test('login checks the password', async () => {
  const wrong = await call('POST', '/auth/login', {
    body: { email, password: 'wrongpass1' },
  });
  assert.strictEqual(wrong.status, 401);

  const res = await call('POST', '/auth/login', {
    body: { email, password: student.password },
  });
  assert.strictEqual(res.status, 200);
  ({ token } = res.body);
  ({ cookie } = res);
});

test('profile needs a token', async () => {
  assert.strictEqual((await call('GET', '/profile')).status, 401);
  const res = await call('GET', '/profile', { token });
  assert.strictEqual(res.status, 200);
  assert.deepStrictEqual(res.body.purchases, []);
  assert.strictEqual(res.body.cart_count, 0);
});

test('refresh token works only once', async () => {
  const first = await call('POST', '/auth/refresh', { cookie });
  assert.strictEqual(first.status, 200);
  const again = await call('POST', '/auth/refresh', { cookie });
  assert.strictEqual(again.status, 401);
  cookie = first.cookie;
});

test('profile update cannot change role or email', async () => {
  const res = await call('PUT', '/profile', {
    token,
    body: { full_name: 'New Name', role: 'admin', email: 'x@example.com' },
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.body.user_data.full_name, 'New Name');
  assert.strictEqual(res.body.user_data.role, 'student');
  assert.strictEqual(res.body.user_data.email, email);
});

test('password change needs the current one and ends old sessions', async () => {
  const bad = await call('PUT', '/profile', {
    token,
    body: { password: 'newpassw0rd' },
  });
  assert.strictEqual(bad.status, 422);

  const res = await call('PUT', '/profile', {
    token,
    body: { password: 'newpassw0rd', current_password: student.password },
  });
  assert.strictEqual(res.status, 200);
  const old = await call('POST', '/auth/refresh', { cookie });
  assert.strictEqual(old.status, 401);
  const fresh = await call('POST', '/auth/refresh', { cookie: res.cookie });
  assert.strictEqual(fresh.status, 200);
  cookie = fresh.cookie;
});

test('logout revokes the refresh token', async () => {
  assert.strictEqual(
    (await call('POST', '/auth/logout', { cookie })).status,
    200,
  );
  assert.strictEqual(
    (await call('POST', '/auth/refresh', { cookie })).status,
    401,
  );
});

test('blocked accounts get 403', async () => {
  await User.update({ is_active: false }, { where: { email } });
  assert.strictEqual((await call('GET', '/profile', { token })).status, 403);
  const res = await call('POST', '/auth/login', {
    body: { email, password: 'newpassw0rd' },
  });
  assert.strictEqual(res.status, 403);
});

test('bad JSON and unknown routes use the error shape', async () => {
  const bad = await call('POST', '/auth/login', { body: '{oops' });
  assert.strictEqual(bad.status, 422);
  assert.strictEqual(bad.body.success, false);
  assert.strictEqual((await call('GET', '/nothing')).status, 404);
});

test('teachers can edit bio and avatar, students cannot', async () => {
  const login = async (address) =>
    (
      await call('POST', '/auth/login', {
        body: { email: address, password: student.password },
      })
    ).body.token;
  const teacher = await login(teacherEmail);

  const edited = await call('PUT', '/profile', {
    token: teacher,
    body: { bio: 'Physics teacher' },
  });
  assert.strictEqual(edited.status, 200);
  assert.strictEqual(edited.body.teacher_profile.bio, 'Physics teacher');

  const upload = async (auth, bytes) => {
    const form = new FormData();
    form.append('avatar', new Blob([bytes]), 'photo.png');
    const res = await fetch(`${base}/profile/avatar`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${auth}` },
      body: form,
    });
    return { status: res.status, body: await res.json() };
  };
  const png = Buffer.from('89504e470d0a1a0a0000000d', 'hex');

  assert.strictEqual((await upload(teacher, 'not an image')).status, 422);
  const big = Buffer.concat([png, Buffer.alloc(3 * 1024 * 1024)]);
  assert.strictEqual((await upload(teacher, big)).status, 422);

  const first = await upload(teacher, png);
  assert.strictEqual(first.status, 200);
  const url = first.body.teacher_profile.avatar_url;
  const origin = base.replace('/api', '');
  assert.strictEqual((await fetch(origin + url)).status, 200);

  const second = await upload(teacher, png);
  assert.strictEqual((await fetch(origin + url)).status, 404);
  await deleteAvatar(second.body.teacher_profile.avatar_url);

  await User.update({ is_active: true }, { where: { email } });
  const res = await call('POST', '/auth/login', {
    body: { email, password: 'newpassw0rd' },
  });
  const forbidden = await call('PUT', '/profile', {
    token: res.body.token,
    body: { bio: 'x' },
  });
  assert.strictEqual(forbidden.status, 403);
  assert.strictEqual((await upload(res.body.token, png)).status, 403);
});

test('role access follows the permission levels', () => {
  const allows = (userRole, needed) => {
    let passed = false;
    const res = { status: () => ({ json: () => {} }) };
    requireRole(needed)({ user: { role: userRole } }, res, () => {
      passed = true;
    });
    return passed;
  };
  assert.ok(allows('teacher', 'student'));
  assert.ok(allows('admin', 'teacher'));
  assert.ok(!allows('student', 'teacher'));
  assert.ok(!allows('teacher', 'admin'));
});
