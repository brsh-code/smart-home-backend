const EnergyLog = require('../models/EnergyLog');
const Device = require('../models/Device');

exports.getEnergyUsage = async (req, res) => {
  try {
    const { period = 'day' } = req.query;
    const startDate = new Date();
    
    if (period === 'day') startDate.setDate(startDate.getDate() - 1);
    else if (period === 'week') startDate.setDate(startDate.getDate() - 7);
    else if (period === 'month') startDate.setMonth(startDate.getMonth() - 1);
    
    const logs = await EnergyLog.find({
      user: req.user._id,
      timestamp: { $gte: startDate }
    }).sort({ timestamp: 1 });
    
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.logEnergyUsage = async (deviceId, powerConsumption) => {
  try {
    const device = await Device.findById(deviceId);
    if (!device) return;
    
    const log = new EnergyLog({
      device: deviceId,
      user: device.user,
      powerConsumption,
      timestamp: new Date()
    });
    
    await log.save();
  } catch (error) {
    console.error('Energy logging failed:', error);
  }
};

exports.getDeviceEnergy = async (req, res) => {
  try {
    const logs = await EnergyLog.find({
      device: req.params.deviceId,
      user: req.user._id
    }).sort({ timestamp: -1 }).limit(100);
    
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};