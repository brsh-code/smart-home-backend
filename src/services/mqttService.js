const mqtt = require('mqtt');
const Device = require('../models/Device');

class MQTTService {
  constructor() {
    this.client = null;
    this.isConnected = false;
    this.subscriptions = new Map();
  }

  connect() {
    if (this.client) return;

    const brokerUrl = process.env.MQTT_BROKER || 'mqtt://localhost:1883';
    
    this.client = mqtt.connect(brokerUrl, {
      clientId: `smart-home-server-${Date.now()}`,
      clean: true,
      connectTimeout: 4000,
      reconnectPeriod: 1000
    });

    this.client.on('connect', () => {
      console.log('✅ MQTT Connected to broker');
      this.isConnected = true;
      this.subscribeToDefaultTopics();
    });

    this.client.on('error', (error) => {
      console.error('❌ MQTT Error:', error.message);
      this.isConnected = false;
    });

    this.client.on('message', this.handleMessage.bind(this));
  }

  subscribeToDefaultTopics() {
    // Subscribe to device status updates
    this.subscribe('device/+/status', (topic, message) => {
      this.handleDeviceStatus(topic, message);
    });

    // Subscribe to sensor data
    this.subscribe('sensor/+/data', (topic, message) => {
      this.handleSensorData(topic, message);
    });

    console.log('📡 Subscribed to default MQTT topics');
  }

  async handleDeviceStatus(topic, message) {
    try {
      const data = JSON.parse(message.toString());
      const deviceId = topic.split('/')[1];

      // Update device status in database
      await Device.findOneAndUpdate(
        { deviceId },
        {
          status: data.status || 'online',
          isOn: data.isOn !== undefined ? data.isOn : true,
          lastSeen: new Date(),
          'settings.brightness': data.brightness,
          'settings.temperature': data.temperature
        }
      );

      console.log(`📱 Device ${deviceId} status updated: ${data.status}`);
    } catch (error) {
      console.error('Error handling device status:', error.message);
    }
  }

  async handleSensorData(topic, message) {
    try {
      const data = JSON.parse(message.toString());
      const sensorId = topic.split('/')[1];

      console.log(`📊 Sensor ${sensorId} data:`, data);
      
      // Here you can save sensor data to database
      // or trigger automations based on sensor readings
    } catch (error) {
      console.error('Error handling sensor data:', error.message);
    }
  }

  subscribe(topic, callback) {
    if (!this.isConnected) {
      console.warn('MQTT not connected, cannot subscribe');
      return;
    }

    this.client.subscribe(topic, (err) => {
      if (err) {
        console.error(`Error subscribing to ${topic}:`, err.message);
      } else {
        console.log(`✅ Subscribed to: ${topic}`);
        this.subscriptions.set(topic, callback);
      }
    });
  }

  unsubscribe(topic) {
    if (!this.isConnected) return;

    this.client.unsubscribe(topic);
    this.subscriptions.delete(topic);
    console.log(`❌ Unsubscribed from: ${topic}`);
  }

  publish(topic, message) {
    if (!this.isConnected) {
      console.warn('MQTT not connected, message not published:', topic);
      return false;
    }

    const payload = typeof message === 'object' 
      ? JSON.stringify(message) 
      : message;

    this.client.publish(topic, payload, { qos: 1 }, (error) => {
      if (error) {
        console.error(`Error publishing to ${topic}:`, error.message);
      } else {
        console.log(`📤 Published to ${topic}:`, message);
      }
    });

    return true;
  }

  handleMessage(topic, message) {
    const callback = this.subscriptions.get(topic);
    if (callback) {
      callback(topic, message);
    }
  }

  disconnect() {
    if (this.client) {
      this.client.end();
      this.isConnected = false;
      console.log('🔌 MQTT Disconnected');
    }
  }
}

module.exports = new MQTTService();