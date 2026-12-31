const sequelize = require('../config/database');
const User = require('./User');
const TeacherProfile = require('./TeacherProfile');
const RefreshToken = require('./RefreshToken');

User.hasOne(TeacherProfile, { foreignKey: 'user_id', onDelete: 'CASCADE' });
TeacherProfile.belongsTo(User, { foreignKey: 'user_id' });
User.hasMany(RefreshToken, { foreignKey: 'user_id', onDelete: 'CASCADE' });
RefreshToken.belongsTo(User, { foreignKey: 'user_id' });

module.exports = { sequelize, User, TeacherProfile, RefreshToken };
