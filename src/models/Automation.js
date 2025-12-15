const mongoose = require('mongoose');

const automationSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Automation name is required'],
    trim: true,
    minlength: [2, 'Automation name must be at least 2 characters'],
    maxlength: [50, 'Automation name cannot exceed 50 characters'],
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
  },
  description: {
    type: String,
    maxlength: [200, 'Description cannot exceed 200 characters'],
  },
  trigger: {
    type: {
      type: String,
      required: [true, 'Trigger type is required'],
      enum: ['time', 'device', 'location', 'weather', 'manual', 'schedule', 'sunrise', 'sunset'],
    },
    value: mongoose.Schema.Types.Mixed,
    device: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Device',
    },
    condition: {
      operator: {
        type: String,
        enum: ['eq', 'neq', 'gt', 'lt', 'gte', 'lte', 'contains'],
      },
      value: mongoose.Schema.Types.Mixed,
    },
  },
  actions: [{
    device: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Device',
      required: true,
    },
    action: {
      type: String,
      required: true,
      enum: ['turnOn', 'turnOff', 'toggle', 'setBrightness', 'setTemperature', 'setColor', 'setMode', 'lock', 'unlock', 'record', 'stopRecording'],
    },
    value: mongoose.Schema.Types.Mixed,
    delay: {
      type: Number, // in seconds
      min: 0,
      default: 0,
    },
  }],
  conditions: [{
    type: {
      type: String,
      enum: ['time', 'device', 'location', 'weather', 'presence'],
    },
    value: mongoose.Schema.Types.Mixed,
    operator: {
      type: String,
      enum: ['and', 'or'],
      default: 'and',
    },
  }],
  schedule: {
    enabled: {
      type: Boolean,
      default: false,
    },
    startDate: Date,
    endDate: Date,
    days: [{
      type: String,
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
    }],
    startTime: String, // HH:MM format
    endTime: String,   // HH:MM format
    repeat: {
      type: String,
      enum: ['once', 'daily', 'weekly', 'monthly', 'yearly'],
      default: 'daily',
    },
  },
  enabled: {
    type: Boolean,
    default: true,
  },
  lastTriggered: {
    type: Date,
  },
  triggerCount: {
    type: Number,
    default: 0,
  },
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
  },
  priority: {
    type: Number,
    min: 1,
    max: 10,
    default: 5,
  },
  notification: {
    enabled: {
      type: Boolean,
      default: true,
    },
    type: {
      type: String,
      enum: ['email', 'push', 'sms', 'all'],
      default: 'push',
    },
    message: String,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes
automationSchema.index({ user: 1 });
automationSchema.index({ enabled: 1 });
automationSchema.index({ 'trigger.type': 1 });

// Virtual for automation status
automationSchema.virtual('status').get(function() {
  if (!this.enabled) return 'disabled';
  if (this.schedule.enabled) {
    const now = new Date();
    if (this.schedule.endDate && now > this.schedule.endDate) return 'expired';
    if (this.schedule.startDate && now < this.schedule.startDate) return 'scheduled';
  }
  return 'active';
});

// Method to trigger automation
automationSchema.methods.triggerAutomation = function() {
  this.lastTriggered = Date.now();
  this.triggerCount += 1;
  return this.save();
};

// Method to check if automation should run
automationSchema.methods.shouldRun = function(currentConditions = {}) {
  if (!this.enabled) return false;
  
  // Check schedule
  if (this.schedule.enabled) {
    const now = new Date();
    
    // Check date range
    if (this.schedule.startDate && now < this.schedule.startDate) return false;
    if (this.schedule.endDate && now > this.schedule.endDate) return false;
    
    // Check days of week
    if (this.schedule.days.length > 0) {
      const dayNames = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
      const currentDay = dayNames[now.getDay()];
      if (!this.schedule.days.includes(currentDay)) return false;
    }
    
    // Check time range
    if (this.schedule.startTime && this.schedule.endTime) {
      const currentTime = now.toTimeString().slice(0, 5); // HH:MM format
      if (currentTime < this.schedule.startTime || currentTime > this.schedule.endTime) return false;
    }
  }
  
  // Check conditions
  if (this.conditions.length > 0) {
    // Simplified condition checking - in real app, implement full logic
    const allConditionsMet = this.conditions.every(condition => {
      // Basic implementation - expand based on condition type
      return true;
    });
    
    if (!allConditionsMet) return false;
  }
  
  return true;
};

const Automation = mongoose.model('Automation', automationSchema);

module.exports = Automation;