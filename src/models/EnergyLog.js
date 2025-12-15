const mongoose = require('mongoose');

const energyLogSchema = new mongoose.Schema({
  device: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    required: [true, 'Device is required'],
  },
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User is required'],
  },
  room: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Room',
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  period: {
    type: String,
    enum: ['minute', 'hour', 'day', 'week', 'month'],
    default: 'hour',
  },
  measurements: {
    power: { // in watts
      type: Number,
      min: 0,
      required: true,
    },
    voltage: { // in volts
      type: Number,
      min: 0,
    },
    current: { // in amps
      type: Number,
      min: 0,
    },
    energy: { // in watt-hours
      type: Number,
      min: 0,
      default: 0,
    },
    powerFactor: {
      type: Number,
      min: 0,
      max: 1,
    },
    frequency: { // in Hz
      type: Number,
      min: 0,
    },
  },
  cost: {
    amount: {
      type: Number,
      min: 0,
      default: 0,
    },
    currency: {
      type: String,
      default: 'USD',
    },
    rate: { // cost per kWh
      type: Number,
      min: 0,
      default: 0.12,
    },
  },
  carbonFootprint: {
    co2: { // in kg
      type: Number,
      min: 0,
      default: 0,
    },
    equivalent: { // equivalent trees
      type: Number,
      min: 0,
      default: 0,
    },
  },
  peakHours: {
    type: Boolean,
    default: false,
  },
  weather: {
    temperature: Number,
    humidity: Number,
  },
  metadata: {
    source: {
      type: String,
      enum: ['device', 'calculated', 'estimated'],
      default: 'device',
    },
    accuracy: {
      type: Number,
      min: 0,
      max: 100,
      default: 95,
    },
    notes: String,
  },
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
});

// Indexes for efficient queries
energyLogSchema.index({ device: 1, timestamp: -1 });
energyLogSchema.index({ user: 1, timestamp: -1 });
energyLogSchema.index({ room: 1, timestamp: -1 });
energyLogSchema.index({ timestamp: 1 });

// Virtual for formatted date
energyLogSchema.virtual('date').get(function() {
  return this.timestamp.toISOString().split('T')[0];
});

// Virtual for formatted time
energyLogSchema.virtual('time').get(function() {
  return this.timestamp.toTimeString().slice(0, 5);
});

// Virtual for cost per hour
energyLogSchema.virtual('costPerHour').get(function() {
  if (this.period === 'hour') {
    return this.cost.amount;
  }
  return this.cost.amount / 24; // approximate
});

// Static method to get daily summary
energyLogSchema.statics.getDailySummary = async function(userId, date) {
  const startDate = new Date(date);
  startDate.setHours(0, 0, 0, 0);
  
  const endDate = new Date(date);
  endDate.setHours(23, 59, 59, 999);
  
  return this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        timestamp: { $gte: startDate, $lte: endDate },
        period: 'hour',
      },
    },
    {
      $group: {
        _id: null,
        totalEnergy: { $sum: '$measurements.energy' },
        totalCost: { $sum: '$cost.amount' },
        avgPower: { $avg: '$measurements.power' },
        maxPower: { $max: '$measurements.power' },
        minPower: { $min: '$measurements.power' },
        count: { $sum: 1 },
      },
    },
  ]);
};

// Static method to get monthly statistics
energyLogSchema.statics.getMonthlyStats = async function(userId, year, month) {
  const startDate = new Date(year, month - 1, 1);
  const endDate = new Date(year, month, 0, 23, 59, 59, 999);
  
  return this.aggregate([
    {
      $match: {
        user: mongoose.Types.ObjectId(userId),
        timestamp: { $gte: startDate, $lte: endDate },
        period: 'day',
      },
    },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
        totalEnergy: { $sum: '$measurements.energy' },
        totalCost: { $sum: '$cost.amount' },
        avgPower: { $avg: '$measurements.power' },
      },
    },
    {
      $sort: { _id: 1 },
    },
  ]);
};

// Pre-save middleware to calculate energy if not provided
energyLogSchema.pre('save', function(next) {
  if (!this.measurements.energy && this.measurements.power && this.period === 'hour') {
    // Calculate energy for 1 hour: power (W) * time (1h) = energy (Wh)
    this.measurements.energy = this.measurements.power * 1;
  }
  
  // Calculate cost
  if (this.measurements.energy && this.cost.rate) {
    // Convert Wh to kWh and calculate cost
    const energyKWh = this.measurements.energy / 1000;
    this.cost.amount = energyKWh * this.cost.rate;
  }
  
  // Calculate carbon footprint (simplified: 0.5 kg CO2 per kWh)
  if (this.measurements.energy) {
    const energyKWh = this.measurements.energy / 1000;
    this.carbonFootprint.co2 = energyKWh * 0.5;
    this.carbonFootprint.equivalent = this.carbonFootprint.co2 / 21; // 1 tree absorbs ~21kg CO2 per year
  }
  
  next();
});

const EnergyLog = mongoose.model('EnergyLog', energyLogSchema);

module.exports = EnergyLog;