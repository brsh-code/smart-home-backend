const mongoose = require('mongoose');

const securityLogSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
  },
  device: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
  },
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
  },
  eventType: {
    type: String,
    required: [true, 'Event type is required'],
    enum: [
      'motion', 'door_open', 'door_close', 'window_open', 'window_close',
      'lock', 'unlock', 'camera_motion', 'camera_person', 'camera_vehicle',
      'glass_break', 'water_leak', 'fire', 'smoke', 'temperature_alert',
      'power_outage', 'tamper', 'arm', 'disarm', 'alarm', 'silence',
      'test', 'maintenance', 'firmware_update', 'connection_lost',
      'connection_restored', 'battery_low', 'geofence_enter', 'geofence_exit'
    ],
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium',
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  location: {
    coordinates: {
      x: Number,
      y: Number,
      z: Number,
    },
    description: String,
  },
  details: {
    description: String,
    value: mongoose.Schema.Types.Mixed,
    duration: Number, // in seconds
    confidence: {
      type: Number,
      min: 0,
      max: 100,
    },
    imageUrl: String,
    videoUrl: String,
    audioUrl: String,
  },
  source: {
    type: {
      type: String,
      enum: ['device', 'manual', 'system', 'automation', 'api'],
      default: 'device',
    },
    ipAddress: String,
    userAgent: String,
  },
  acknowledged: {
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    at: Date,
    notes: String,
  },
  resolved: {
    by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    at: Date,
    resolution: {
      type: String,
      enum: ['false_alarm', 'resolved', 'maintenance', 'ignored', 'escalated'],
    },
    notes: String,
  },
  automationTriggered: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Automation',
  }],
  notifications: [{
    type: {
      type: String,
      enum: ['email', 'push', 'sms', 'call'],
    },
    sent: Date,
    delivered: Boolean,
    read: Boolean,
  }],
  metadata: {
    sessionId: String,
    requestId: String,
    correlationId: String,
    tags: [String],
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes for efficient queries
securityLogSchema.index({ user: 1, timestamp: -1 });
securityLogSchema.index({ eventType: 1, timestamp: -1 });
securityLogSchema.index({ severity: 1, timestamp: -1 });
securityLogSchema.index({ acknowledged: 1 });
securityLogSchema.index({ resolved: 1 });

// Virtual for event status
securityLogSchema.virtual('status').get(function() {
  if (this.resolved.at) return 'resolved';
  if (this.acknowledged.at) return 'acknowledged';
  return 'new';
});

// Virtual for event icon
securityLogSchema.virtual('icon').get(function() {
  const icons = {
    motion: '🚶',
    door_open: '🚪',
    door_close: '🚪',
    lock: '🔒',
    unlock: '🔓',
    camera_motion: '📹',
    alarm: '🚨',
    fire: '🔥',
    smoke: '💨',
  };
  return icons[this.eventType] || '📋';
});

// Virtual for event color based on severity
securityLogSchema.virtual('color').get(function() {
  const colors = {
    low: 'blue',
    medium: 'yellow',
    high: 'orange',
    critical: 'red',
  };
  return colors[this.severity] || 'gray';
});

// Static method to get recent events
securityLogSchema.statics.getRecentEvents = async function(userId, limit = 50) {
  return this.find({ user: userId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('device', 'name type')
    .populate('room', 'name')
    .lean();
};

// Static method to get event statistics
securityLogSchema.statics.getEventStats = async function(userId, startDate, endDate) {
  return this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        timestamp: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: {
          eventType: '$eventType',
          severity: '$severity',
        },
        count: { $sum: 1 },
        acknowledged: {
          $sum: { $cond: [{ $ifNull: ['$acknowledged.at', false] }, 1, 0] },
        },
        resolved: {
          $sum: { $cond: [{ $ifNull: ['$resolved.at', false] }, 1, 0] },
        },
      },
    },
    {
      $sort: { count: -1 },
    },
  ]);
};

// Method to acknowledge event
securityLogSchema.methods.acknowledge = function(userId, notes = '') {
  this.acknowledged = {
    by: userId,
    at: new Date(),
    notes,
  };
  return this.save();
};

// Method to resolve event
securityLogSchema.methods.resolve = function(userId, resolution = 'resolved', notes = '') {
  this.resolved = {
    by: userId,
    at: new Date(),
    resolution,
    notes,
  };
  return this.save();
};

// Pre-save middleware
securityLogSchema.pre('save', function(next) {
  // Auto-acknowledge low severity events
  if (this.severity === 'low' && !this.acknowledged.at) {
    this.acknowledged = {
      at: new Date(),
      notes: 'Auto-acknowledged by system',
    };
  }
  
  next();
});

const SecurityLog = mongoose.model('SecurityLog', securityLogSchema);

module.exports = SecurityLog;