const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const TeacherProfile = sequelize.define(
  'TeacherProfile',
  {
    id: {
      type: DataTypes.BIGINT.UNSIGNED,
      autoIncrement: true,
      primaryKey: true,
    },
    user_id: {
      type: DataTypes.BIGINT.UNSIGNED,
      allowNull: false,
      unique: true,
    },
    bio: { type: DataTypes.TEXT, allowNull: true },
    avatar_path: { type: DataTypes.STRING(255), allowNull: true },
    current_balance: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
    total_earnings: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
  },
  { tableName: 'teacher_profiles', timestamps: false },
);

module.exports = TeacherProfile;
