module.exports = {
  DEVICE_TYPES: {
    LIGHT: 'light',
    THERMOSTAT: 'thermostat',
    LOCK: 'lock',
    CAMERA: 'camera',
    SENSOR: 'sensor',
    SWITCH: 'switch',
    OUTLET: 'outlet'
  },
  
  ROOM_TYPES: {
    LIVING_ROOM: 'living_room',
    BEDROOM: 'bedroom',
    KITCHEN: 'kitchen',
    BATHROOM: 'bathroom',
    OFFICE: 'office',
    GARAGE: 'garage',
    OTHER: 'other'
  },
  
  DEVICE_STATUS: {
    ONLINE: 'online',
    OFFLINE: 'offline',
    ERROR: 'error',
    MAINTENANCE: 'maintenance'
  },
  
  USER_ROLES: {
    USER: 'user',
    ADMIN: 'admin'
  },
  
  MQTT_TOPICS: {
    DEVICE_STATUS: 'device/status',
    DEVICE_CONTROL: 'device/control',
    SENSOR_DATA: 'sensor/data',
    ROOM_CLIMATE: 'room/climate'
  },
  
  JWT_EXPIRY: '24h',
  
  PAGINATION: {
    DEFAULT_LIMIT: 10,
    DEFAULT_PAGE: 1
  }
};