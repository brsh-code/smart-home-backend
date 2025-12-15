const SecurityLog = require('../models/SecurityLog');
const Device = require('../models/Device');

exports.getSecurityLogs = async (req, res) => {
  try {
    const logs = await SecurityLog.find({ user: req.user._id })
      .populate('device', 'name type')
      .sort({ timestamp: -1 })
      .limit(50);
    
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.logSecurityEvent = async (deviceId, eventType, details) => {
  try {
    const device = await Device.findById(deviceId);
    if (!device) return;
    
    const log = new SecurityLog({
      device: deviceId,
      user: device.user,
      eventType,
      details,
      timestamp: new Date()
    });
    
    await log.save();
  } catch (error) {
    console.error('Security logging failed:', error);
  }
};

exports.getRecentAlerts = async (req, res) => {
  try {
    const alerts = await SecurityLog.find({
      user: req.user._id,
      eventType: { $in: ['intrusion', 'motion', 'unauthorized_access'] }
    }).sort({ timestamp: -1 }).limit(10);
    
    res.json(alerts);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};