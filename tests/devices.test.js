const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Device = require('../src/models/Device');
const Room = require('../src/models/Room');

describe('Device Endpoints', () => {
  let token;
  let userId;
  let roomId;
  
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
      name: 'Living Room',
      user: userId
    });
    
    roomId = room._id;
    
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({
        email: 'test@example.com',
        password: 'password123'
      });
    
    token = loginRes.body.token;
  });
  
  test('POST /api/devices - should create device', async () => {
    const res = await request(app)
      .post('/api/devices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Smart Light',
        type: 'light',
        roomId: roomId.toString()
      });
    
    expect(res.statusCode).toEqual(201);
    expect(res.body).toHaveProperty('deviceId');
  });
});