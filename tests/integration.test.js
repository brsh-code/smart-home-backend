const request = require('supertest');
const app = require('../src/app');
const mongoose = require('mongoose');
const User = require('../src/models/User');
const Device = require('../src/models/Device');
const Room = require('../src/models/Room');

describe('Integration Tests', () => {
  let token;
  let userId;
  let roomId;
  
  beforeAll(async () => {
    await mongoose.connect(process.env.MONGODB_URI_TEST || 'mongodb://localhost:27017/smart-home-test');
  });
  
  beforeEach(async () => {
    await User.deleteMany({});
    await Device.deleteMany({});
    await Room.deleteMany({});
    
    const user = await User.create({
      username: 'testuser',
      email: 'test@example.com',
      password: 'password123'
    });
    
    userId = user._id;
    
    const room = await Room.create({
      name: 'Test Room',
      user: userId
    });
    
    roomId = room._id;
    
    const res = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'password123'
      });
    
    token = res.body.token;
  });
  
  afterAll(async () => {
    await mongoose.connection.close();
  });
  
  test('Full flow: Room → Device → Control', async () => {
    const deviceRes = await request(app)
      .post('/api/devices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Test Light',
        type: 'light',
        roomId: roomId.toString()
      });
    
    expect(deviceRes.statusCode).toBe(201);
    
    const controlRes = await request(app)
      .post(`/api/devices/${deviceRes.body._id}/control`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        action: 'on'
      });
    
    expect(controlRes.statusCode).toBe(200);
  });
});