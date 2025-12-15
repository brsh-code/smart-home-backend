const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Room name is required'],
    trim: true,
    minlength: [2, 'Room name must be at least 2 characters'],
    maxlength: [30, 'Room name cannot exceed 30 characters'],
    unique: true,
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
  },
  type: {
    type: String,
    enum: ['living', 'bedroom', 'kitchen', 'bathroom', 'office', 'garage', 'garden', 'hallway', 'dining', 'other'],
    default: 'other',
  },
  icon: {
    type: String,
    default: '🏠',
  },
  temperature: {
    current: {
      type: Number,
      min: 10,
      max: 40,
      default: 22,
    },
    target: {
      type: Number,
      min: 16,
      max: 28,
      default: 22,
    },
    unit: {
      type: String,
      enum: ['C', 'F'],
      default: 'C',
    },
  },
  humidity: {
    type: Number,
    min: 0,
    max: 100,
    default: 45,
  },
  lighting: {
    brightness: {
      type: Number,
      min: 0,
      max: 100,
      default: 75,
    },
    color: {
      type: String,
      default: '#FFFFFF',
    },
  },
  devices: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
  }],
  automation: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Automation',
  },
  settings: {
    energySaving: {
      type: Boolean,
      default: true,
    },
    autoLights: {
      type: Boolean,
      default: true,
    },
    motionDetection: {
      type: Boolean,
      default: true,
    },
    privacyMode: {
      type: Boolean,
      default: false,
    },
  },
  statistics: {
    deviceCount: {
      type: Number,
      default: 0,
    },
    energyUsage: {
      type: Number,
      default: 0,
    },
    lastUpdated: {
      type: Date,
      default: Date.now,
    },
  },
  location: {
    floor: {
      type: Number,
      default: 1,
    },
    coordinates: {
      x: Number,
      y: Number,
    },
    area: {
      type: Number, // in square meters
      min: 0,
    },
  },
  isActive: {
    type: Boolean,
    default: true,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Virtual for room devices count
roomSchema.virtual('deviceCount').get(function() {
  return this.devices.length;
});

// Virtual for online devices count
roomSchema.virtual('onlineDevices').get(function() {
  return this.devices.filter(device => device.status === 'online').length;
});

// Pre-save middleware to update statistics
roomSchema.pre('save', function(next) {
  this.statistics.deviceCount = this.devices.length;
  this.statistics.lastUpdated = Date.now();
  next();
});

// Static method to find rooms by user
roomSchema.statics.findByUser = function(userId) {
  return this.find({ user: userId }).populate('devices');
};

// Method to add device to room
roomSchema.methods.addDevice = function(deviceId) {
  if (!this.devices.includes(deviceId)) {
    this.devices.push(deviceId);
  }
  return this.save();
};

// Method to remove device from room
roomSchema.methods.removeDevice = function(deviceId) {
  this.devices = this.devices.filter(id => id.toString() !== deviceId.toString());
  return this.save();
};

// Method to calculate room energy usage
roomSchema.methods.calculateEnergyUsage = async function() {
  const Device = mongoose.model('Device');
  const devices = await Device.find({ _id: { $in: this.devices } });
  
  const energyUsage = devices.reduce((total, device) => {
    return total + (device.values.power || 0);
  }, 0);
  
  this.statistics.energyUsage = energyUsage;
  return this.save();
};

const Room = mongoose.model('Room', roomSchema);

module.exports = Room;