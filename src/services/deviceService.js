const Device = require('../models/Device');

class DeviceService {
  async updateDeviceStatus(deviceId, status) {
    return Device.findByIdAndUpdate(
      deviceId,
      { status, lastSeen: new Date() },
      { new: true }
    );
  }
  
  async getDeviceStatistics(userId) {
    const devices = await Device.find({ user: userId });
    
    return {
      total: devices.length,
      online: devices.filter(d => d.status === 'online').length,
      offline: devices.filter(d => d.status === 'offline').length,
      byType: devices.reduce((acc, device) => {
        acc[device.type] = (acc[device.type] || 0) + 1;
        return acc;
      }, {})
    };
  }
  
  async findDevicesByRoom(roomId) {
    return Device.find({ room: roomId }).populate('room');
  }
}

module.exports = new DeviceService();