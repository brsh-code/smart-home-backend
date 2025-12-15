# Smart Home Backend

## Setup
1. Clone repository
2. Run `npm install`
3. Create `.env` file
4. Run `npm run dev`

## Environment Variables
PORT=5000
MONGODB_URI=mongodb://localhost:27017/smart-home
JWT_SECRET=your-secret-key
MQTT_BROKER=mqtt://localhost:1883

## API Documentation
http://localhost:5000/api-docs

## Endpoints
- POST /api/auth/register
- POST /api/auth/login
- GET /api/devices
- POST /api/devices
- GET /api/rooms
- POST /api/rooms