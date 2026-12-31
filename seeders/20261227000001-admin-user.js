'use strict';

const bcrypt = require('bcryptjs');

// Creates the first admin from ADMIN_EMAIL and ADMIN_PASSWORD in .env
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || '';
    if (!email || password.length < 8) {
      console.log(
        'Admin not created: set ADMIN_EMAIL and ADMIN_PASSWORD (8+ characters).',
      );
      return;
    }

    const [existing] = await queryInterface.sequelize.query(
      'SELECT id FROM users WHERE email = :email',
      { replacements: { email } },
    );
    if (existing.length) return;

    await queryInterface.bulkInsert('users', [
      {
        full_name: 'Admin',
        email,
        password_hash: await bcrypt.hash(password, 12),
        role: 'admin',
        is_active: true,
        created_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
    await queryInterface.bulkDelete('users', { email, role: 'admin' });
  },
};
