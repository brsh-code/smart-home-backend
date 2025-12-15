const mongoose = require('mongoose');

const deviceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Device name is required'],
    trim: true,
    minlength: [2, 'Device name must be at least 2 characters'],
    maxlength: [50, 'Device name cannot exceed 50 characters'],
  },
  deviceId: {
    type: String,
    required: [true, 'Device ID is required'],
    unique: true,
    uppercase: true,
  },
  type: {
    type: String,
    required: [true, 'Device type is required'],
    enum: ['light', 'thermostat', 'camera', 'plug', 'sensor', 'lock', 'tv', 'speaker', 'other'],
  },
  category: {
    type: String,
    enum: ['lighting', 'climate', 'security', 'entertainment', 'appliance', 'sensor', 'other'],
    default: 'other',
  },
  status: {
    type: String,
    enum: ['online', 'offline', 'error', 'updating'],
    default: 'offline',
  },
  isOn: {
    type: Boolean,
    default: false,
  },
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
    required: [true, 'Room is required'],
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
  },
  settings: {
    brightness: {
      type: Number,
      min: 0,
      max: 100,
      default: 100,
    },
    color: {
      type: String,
      default: '#FFFFFF',
    },
    temperature: {
      type: Number,
      min: 10,
      max: 35,
      default: 22,
    },
    mode: {
      type: String,
      enum: ['auto', 'cool', 'heat', 'fan', 'dry'],
      default: 'auto',
    },
    fanSpeed: {
      type: String,
      enum: ['auto', 'low', 'medium', 'high'],
      default: 'auto',
    },
    recording: {
      type: Boolean,
      default: false,
    },
    motionDetection: {
      type: Boolean,
      default: true,
    },
    nightVision: {
      type: Boolean,
      default: true,
    },
    powerConsumption: {
      type: Number,
      default: 0,
    },
    schedule: {
      enabled: { type: Boolean, default: false },
      startTime: String,
      endTime: String,
      days: [String],
    },
  },
  values: {
    temperature: Number,
    humidity: Number,
    power: Number,
    voltage: Number,
    current: Number,
    motion: Boolean,
    contact: Boolean,
    battery: Number,
    signal: Number,
  },
  lastSeen: {
    type: Date,
    default: Date.now,
  },
  firmware: {
    version: String,
    lastUpdate: Date,
  },
  location: {
    x: Number,
    y: Number,
    z: Number,
  },
  metadata: {
    manufacturer: String,
    model: String,
    serialNumber: String,
    macAddress: String,
    ipAddress: String,
  },
  isFavorite: {
    type: Boolean,
    default: false,
  },
  automationRules: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Automation',
  }],
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes for faster queries
deviceSchema.index({ user: 1, room: 1 });
deviceSchema.index({ type: 1 });
deviceSchema.index({ status: 1 });
deviceSchema.index({ lastSeen: 1 });

// Virtual for device status
deviceSchema.virtual('statusDescription').get(function() {
  const statusMap = {
    online: 'Device is online and responding',
    offline: 'Device is offline or not responding',
    error: 'Device is reporting an error',
    updating: 'Device firmware is updating',
  };
  return statusMap[this.status] || 'Unknown status';
});

// Virtual for device icon
deviceSchema.virtual('icon').get(function() {
  const icons = {
    light: '💡',
    thermostat: '🌡️',
    camera: '📹',
    plug: '🔌',
    sensor: '🚨',
    lock: '🔒',
    tv: '📺',
    speaker: '🔊',
    other: '📱',
  };
  return icons[this.type] || '📱';
});

// Method to toggle device on/off
deviceSchema.methods.toggle = function() {
  this.isOn = !this.isOn;
  this.lastSeen = Date.now();
  return this.save();
};

// Method to update device values
deviceSchema.methods.updateValues = function(newValues) {
  this.values = { ...this.values, ...newValues };
  this.lastSeen = Date.now();
  return this.save();
};

// Pre-save middleware
deviceSchema.pre('save', function(next) {
  // Update status based on lastSeen
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
  if (this.lastSeen < fiveMinutesAgo) {
    this.status = 'offline';
  }
  next();
});

const Device = mongoose.model('Device', deviceSchema);

module.exports = Device;