const generateDeviceId = () => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = 'DEV-';
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const generateMqttTopic = (userId, deviceType, deviceId) => {
  return `smart-home/${userId}/${deviceType}/${deviceId}`;
};

const formatResponse = (data, message = 'Success', status = 'success') => {
  return {
    status,
    message,
    data,
    timestamp: new Date().toISOString()
  };
};

const calculateEnergyUsage = (devices) => {
  return devices.reduce((total, device) => {
    if (device.isOn) {
      const power = device.type === 'light' ? 10 : 
                   device.type === 'outlet' ? 50 : 
                   device.type === 'thermostat' ? 100 : 5;
      return total + power;
    }
    return total;
  }, 0);
};

module.exports = {
  generateDeviceId,
  generateMqttTopic,
  formatResponse,
  calculateEnergyUsage
};