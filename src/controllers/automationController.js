const Automation = require('../models/Automation');
const Device = require('../models/Device');
const Room = require('../models/Room');
const mqttService = require('../services/mqttService');

exports.getAllAutomations = async (req, res) => {
  try {
    const automations = await Automation.find({ user: req.user._id })
      .populate('triggerDevice actionDevice')
      .sort({ createdAt: -1 });
    res.json(automations);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createAutomation = async (req, res) => {
  try {
    const { name, triggerDevice, triggerCondition, actionDevice, action } = req.body;
    
    const automation = new Automation({
      name,
      triggerDevice,
      triggerCondition,
      actionDevice,
      action,
      user: req.user._id,
      isActive: true
    });
    
    await automation.save();
    res.status(201).json(automation);
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
};

exports.executeAutomation = async (automationId) => {
  try {
    const automation = await Automation.findById(automationId)
      .populate('actionDevice');
    
    if (!automation || !automation.isActive) return;
    
    await mqttService.publish(`${automation.actionDevice.mqttTopic}/control`, {
      action: automation.action,
      automationId: automation._id
    });
    
    automation.lastTriggered = new Date();
    await automation.save();
  } catch (error) {
    console.error('Automation execution failed:', error);
  }
};