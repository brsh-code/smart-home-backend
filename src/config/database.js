const { Sequelize, DataTypes } = require('sequelize');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: './smart_home.db',
  logging: false
});

// Define models
const User = sequelize.define('User', {
  username: { type: DataTypes.STRING, unique: true },
  email: { type: DataTypes.STRING, unique: true },
  password: DataTypes.STRING,
  role: { type: DataTypes.STRING, defaultValue: 'user' }
});

const Device = sequelize.define('Device', {
  name: DataTypes.STRING,
  type: DataTypes.STRING,
  status: { type: DataTypes.STRING, defaultValue: 'off' },
  room: DataTypes.STRING
});

// Sync database (create tables)
const syncDB = async () => {
  try {
    await sequelize.authenticate();
    console.log('✅ Database connected');

    await sequelize.sync(); // Creates tables
    console.log('✅ Database tables created');

    return { sequelize, User, Device };
  } catch (error) {
    console.error('❌ Database error:', error);
    throw error;
  }
};

module.exports = { sequelize, User, Device, syncDB };