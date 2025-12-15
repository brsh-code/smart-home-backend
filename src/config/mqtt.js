module.exports = {
  brokerUrl: process.env.MQTT_BROKER || 'mqtt://localhost:1883',
  options: {
    clientId: `smart-home-${Date.now()}`,
    clean: true,
    connectTimeout: 4000,
    reconnectPeriod: 1000
  }
};