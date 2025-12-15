const Automation = require('../models/Automation');
const Device = require('../models/Device');

class AutomationService {
  async checkTriggers(deviceId, deviceData) {
    const automations = await Automation.find({
      triggerDevice: deviceId,
      isActive: true
    }).populate('actionDevice');
    
    for (const automation of automations) {
      if (this.evaluateCondition(automation.triggerCondition, deviceData)) {
        await this.executeAutomation(automation);
      }
    }
  }
  
  evaluateCondition(condition, deviceData) {
    return deviceData[condition.field] === condition.value;
  }
  
  async executeAutomation(automation) {
    automation.lastTriggered = new Date();
    await automation.save();
    
    return {
      automationId: automation._id,
      actionDevice: automation.actionDevice._id,
      action: automation.action
    };
  }
}

module.exports = new AutomationService();