const Device = require('../models/Device');
const Room = require('../models/Room');
const User = require('../models/User');
const EnergyLog = require('../models/EnergyLog');
const SecurityLog = require('../models/SecurityLog');
const mqttService = require('../services/mqttService');
const logger = require('../utils/logger');
const { validationResult } = require('express-validator');

// Helper function to emit device update via WebSocket/MQTT
const emitDeviceUpdate = (device, event = 'device.updated') => {
  // Emit via WebSocket if available
  if (global.io) {
    global.io.to(`user:${device.user}`).emit(event, {
      deviceId: device._id,
      updates: device,
    });
  }
  
  // Publish via MQTT
  mqttService.publish(`devices/${device.deviceId}/status`, {
    event,
    deviceId: device._id,
    status: device.status,
    isOn: device.isOn,
    values: device.values,
    timestamp: new Date(),
  });
};

// @desc    Get all devices for current user
// @route   GET /api/devices
// @access  Private
exports.getAllDevices = async (req, res) => {
  try {
    const { page = 1, limit = 20, type, status, room, search } = req.query;
    
    // Build query
    const query = { user: req.user.id };
    
    if (type) query.type = type;
    if (status) query.status = status;
    if (room) query.room = room;
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { 'metadata.manufacturer': { $regex: search, $options: 'i' } },
        { 'metadata.model': { $regex: search, $options: 'i' } },
      ];
    }
    
    // Execute query with pagination
    const skip = (page - 1) * limit;
    
    const devices = await Device.find(query)
      .populate('room', 'name type')
      .sort({ isFavorite: -1, name: 1 })
      .skip(skip)
      .limit(parseInt(limit))
      .lean();
    
    const total = await Device.countDocuments(query);
    
    // Get statistics
    const stats = await Device.aggregate([
      { $match: { user: req.user._id } },
      {
        $group: {
          _id: '$type',
          count: { $sum: 1 },
          online: {
            $sum: { $cond: [{ $eq: ['$status', 'online'] }, 1, 0] },
          },
        },
      },
    ]);
    
    res.status(200).json({
      status: 'success',
      data: {
        devices,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit),
        },
        statistics: {
          total,
          byType: stats,
        },
      },
    });
  } catch (error) {
    logger.error('Get all devices error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching devices',
    });
  }
};

// @desc    Get single device
// @route   GET /api/devices/:id
// @access  Private
exports.getDevice = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    })
      .populate('room', 'name type icon')
      .populate('automationRules', 'name enabled')
      .lean();
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    // Get device history (last 24 hours)
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const [energyLogs, securityLogs] = await Promise.all([
      EnergyLog.find({
        device: device._id,
        timestamp: { $gte: twentyFourHoursAgo },
      })
        .sort({ timestamp: -1 })
        .limit(50)
        .lean(),
      
      SecurityLog.find({
        device: device._id,
        timestamp: { $gte: twentyFourHoursAgo },
      })
        .sort({ timestamp: -1 })
        .limit(20)
        .lean(),
    ]);
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
        history: {
          energy: energyLogs,
          security: securityLogs,
        },
      },
    });
  } catch (error) {
    logger.error('Get device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching device',
    });
  }
};

// @desc    Create new device
// @route   POST /api/devices
// @access  Private
exports.createDevice = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        status: 'error',
        errors: errors.array(),
      });
    }
    
    const {
      name,
      deviceId,
      type,
      room,
      settings,
      metadata,
      location,
    } = req.body;
    
    // Check if device ID already exists
    const existingDevice = await Device.findOne({ deviceId });
    if (existingDevice) {
      return res.status(400).json({
        status: 'error',
        message: 'Device ID already exists',
      });
    }
    
    // Check if room exists and belongs to user
    const roomExists = await Room.findOne({ _id: room, user: req.user.id });
    if (!roomExists) {
      return res.status(404).json({
        status: 'error',
        message: 'Room not found',
      });
    }
    
    // Create device
    const device = await Device.create({
      name,
      deviceId: deviceId.toUpperCase(),
      type,
      room,
      user: req.user.id,
      settings: settings || {},
      metadata: metadata || {},
      location: location || {},
      status: 'online',
      lastSeen: new Date(),
    });
    
    // Add device to room
    await roomExists.addDevice(device._id);
    
    // Log device creation
    logger.info(`New device created: ${device.name} (${device.deviceId}) by user ${req.user.email}`);
    
    // Create security log entry
    await SecurityLog.create({
      user: req.user.id,
      device: device._id,
      room: room,
      eventType: 'maintenance',
      severity: 'low',
      details: {
        description: 'Device added to system',
      },
      source: {
        type: 'manual',
      },
    });
    
    // Emit device creation event
    emitDeviceUpdate(device, 'device.created');
    
    res.status(201).json({
      status: 'success',
      data: {
        device,
      },
    });
  } catch (error) {
    logger.error('Create device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error creating device',
    });
  }
};

// @desc    Update device
// @route   PUT /api/devices/:id
// @access  Private
exports.updateDevice = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    const {
      name,
      room,
      settings,
      metadata,
      location,
      isFavorite,
    } = req.body;
    
    // Update fields
    if (name !== undefined) device.name = name;
    if (settings !== undefined) device.settings = { ...device.settings, ...settings };
    if (metadata !== undefined) device.metadata = { ...device.metadata, ...metadata };
    if (location !== undefined) device.location = location;
    if (isFavorite !== undefined) device.isFavorite = isFavorite;
    
    // Handle room change
    if (room && room !== device.room.toString()) {
      // Remove from old room
      const oldRoom = await Room.findById(device.room);
      if (oldRoom) {
        await oldRoom.removeDevice(device._id);
      }
      
      // Add to new room
      const newRoom = await Room.findOne({ _id: room, user: req.user.id });
      if (!newRoom) {
        return res.status(404).json({
          status: 'error',
          message: 'Room not found',
        });
      }
      
      device.room = room;
      await newRoom.addDevice(device._id);
    }
    
    await device.save();
    
    // Log device update
    logger.info(`Device updated: ${device.name} (${device.deviceId}) by user ${req.user.email}`);
    
    // Emit update event
    emitDeviceUpdate(device, 'device.updated');
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
      },
    });
  } catch (error) {
    logger.error('Update device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error updating device',
    });
  }
};

// @desc    Delete device
// @route   DELETE /api/devices/:id
// @access  Private
exports.deleteDevice = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    // Remove device from room
    const room = await Room.findById(device.room);
    if (room) {
      await room.removeDevice(device._id);
    }
    
    // Create security log entry
    await SecurityLog.create({
      user: req.user.id,
      device: device._id,
      room: device.room,
      eventType: 'maintenance',
      severity: 'low',
      details: {
        description: 'Device removed from system',
      },
      source: {
        type: 'manual',
      },
    });
    
    // Log deletion
    logger.info(`Device deleted: ${device.name} (${device.deviceId}) by user ${req.user.email}`);
    
    // Emit deletion event
    if (global.io) {
      global.io.to(`user:${req.user.id}`).emit('device.deleted', {
        deviceId: device._id,
      });
    }
    
    // Delete device
    await device.deleteOne();
    
    res.status(200).json({
      status: 'success',
      message: 'Device deleted successfully',
    });
  } catch (error) {
    logger.error('Delete device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error deleting device',
    });
  }
};

// @desc    Toggle device on/off
// @route   POST /api/devices/:id/toggle
// @access  Private
exports.toggleDevice = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    // Toggle device state
    await device.toggle();
    
    // Create energy log for power devices
    if (device.type === 'light' || device.type === 'plug') {
      await EnergyLog.create({
        device: device._id,
        user: req.user.id,
        room: device.room,
        measurements: {
          power: device.isOn ? device.settings.powerConsumption || 10 : 0,
          energy: device.isOn ? (device.settings.powerConsumption || 10) / 1000 : 0,
        },
        cost: {
          rate: 0.12,
          amount: device.isOn ? (device.settings.powerConsumption || 10) * 0.12 / 1000 : 0,
        },
      });
    }
    
    // Create security log for security devices
    if (device.type === 'lock' || device.type === 'camera') {
      await SecurityLog.create({
        user: req.user.id,
        device: device._id,
        room: device.room,
        eventType: device.type === 'lock' 
          ? (device.isOn ? 'lock' : 'unlock')
          : (device.isOn ? 'camera_motion' : 'maintenance'),
        severity: 'medium',
        details: {
          description: device.isOn 
            ? `Device turned on manually`
            : `Device turned off manually`,
        },
        source: {
          type: 'manual',
        },
      });
    }
    
    // Send MQTT command to actual device
    mqttService.publish(`devices/${device.deviceId}/control`, {
      command: device.isOn ? 'turnOn' : 'turnOff',
      timestamp: new Date(),
      source: 'web',
    });
    
    // Emit update event
    emitDeviceUpdate(device, 'device.toggled');
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
        message: device.isOn ? 'Device turned on' : 'Device turned off',
      },
    });
  } catch (error) {
    logger.error('Toggle device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error toggling device',
    });
  }
};

// @desc    Control device (set specific values)
// @route   POST /api/devices/:id/control
// @access  Private
exports.controlDevice = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    });
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    const { action, value, settings } = req.body;
    
    // Handle different actions
    switch (action) {
      case 'setBrightness':
        if (device.type !== 'light') {
          return res.status(400).json({
            status: 'error',
            message: 'This action is only available for lights',
          });
        }
        device.settings.brightness = Math.min(Math.max(value, 0), 100);
        break;
        
      case 'setTemperature':
        if (device.type !== 'thermostat') {
          return res.status(400).json({
            status: 'error',
            message: 'This action is only available for thermostats',
          });
        }
        device.settings.temperature = Math.min(Math.max(value, 10), 35);
        break;
        
      case 'setColor':
        if (device.type !== 'light') {
          return res.status(400).json({
            status: 'error',
            message: 'This action is only available for lights',
          });
        }
        device.settings.color = value;
        break;
        
      case 'setMode':
        if (device.type !== 'thermostat') {
          return res.status(400).json({
            status: 'error',
            message: 'This action is only available for thermostats',
          });
        }
        device.settings.mode = value;
        break;
        
      case 'updateSettings':
        device.settings = { ...device.settings, ...settings };
        break;
        
      default:
        return res.status(400).json({
          status: 'error',
          message: 'Invalid action',
        });
    }
    
    // Update device values
    if (action === 'setTemperature') {
      device.values.temperature = value;
    }
    
    device.lastSeen = new Date();
    await device.save();
    
    // Send MQTT command to actual device
    mqttService.publish(`devices/${device.deviceId}/control`, {
      command: action,
      value,
      timestamp: new Date(),
      source: 'web',
    });
    
    // Create appropriate log
    if (action === 'setTemperature') {
      await EnergyLog.create({
        device: device._id,
        user: req.user.id,
        room: device.room,
        measurements: {
          power: 50, // Example power for thermostat
          energy: 0.05,
        },
        details: {
          description: `Temperature set to ${value}°C`,
        },
      });
    }
    
    // Emit update event
    emitDeviceUpdate(device, 'device.controlled');
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
        message: `Device ${action} successful`,
      },
    });
  } catch (error) {
    logger.error('Control device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error controlling device',
    });
  }
};

// @desc    Get device statistics
// @route   GET /api/devices/:id/stats
// @access  Private
exports.getDeviceStats = async (req, res) => {
  try {
    const device = await Device.findOne({
      _id: req.params.id,
      user: req.user.id,
    }).lean();
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    
    // Get energy usage statistics
    const energyStats = await EnergyLog.aggregate([
      {
        $match: {
          device: device._id,
          timestamp: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } },
          totalEnergy: { $sum: '$measurements.energy' },
          totalCost: { $sum: '$cost.amount' },
          avgPower: { $avg: '$measurements.power' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]);
    
    // Get security events
    const securityStats = await SecurityLog.aggregate([
      {
        $match: {
          device: device._id,
          timestamp: { $gte: sevenDaysAgo },
        },
      },
      {
        $group: {
          _id: '$eventType',
          count: { $sum: 1 },
          acknowledged: {
            $sum: { $cond: [{ $ifNull: ['$acknowledged.at', false] }, 1, 0] },
          },
          resolved: {
            $sum: { $cond: [{ $ifNull: ['$resolved.at', false] }, 1, 0] },
          },
        },
      },
      { $sort: { count: -1 } },
    ]);
    
    // Calculate uptime (last 24 hours)
    const recentLogs = await EnergyLog.find({
      device: device._id,
      timestamp: { $gte: twentyFourHoursAgo },
    }).sort({ timestamp: 1 });
    
    let onlineTime = 0;
    let totalTime = 24 * 60; // 24 hours in minutes
    
    if (recentLogs.length > 0) {
      // Simplified uptime calculation
      const onlineLogs = recentLogs.filter(log => log.measurements.power > 0);
      onlineTime = (onlineLogs.length / recentLogs.length) * 100;
    }
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
        statistics: {
          energy: energyStats,
          security: securityStats,
          uptime: {
            percentage: Math.round(onlineTime),
            last24Hours: onlineTime,
          },
          usage: {
            dailyAverage: energyStats.reduce((sum, day) => sum + day.totalEnergy, 0) / Math.max(energyStats.length, 1),
            totalCost: energyStats.reduce((sum, day) => sum + day.totalCost, 0),
          },
        },
      },
    });
  } catch (error) {
    logger.error('Get device stats error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error fetching device statistics',
    });
  }
};

// @desc    Bulk control multiple devices
// @route   POST /api/devices/bulk-control
// @access  Private
exports.bulkControl = async (req, res) => {
  try {
    const { deviceIds, action, value, roomId } = req.body;
    
    if (!deviceIds || !Array.isArray(deviceIds) || deviceIds.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'Please provide device IDs',
      });
    }
    
    // Build query
    const query = {
      _id: { $in: deviceIds },
      user: req.user.id,
    };
    
    if (roomId) {
      query.room = roomId;
    }
    
    const devices = await Device.find(query);
    
    if (devices.length === 0) {
      return res.status(404).json({
        status: 'error',
        message: 'No devices found',
      });
    }
    
    // Update all devices
    const updatePromises = devices.map(async (device) => {
      switch (action) {
        case 'turnOn':
          device.isOn = true;
          break;
        case 'turnOff':
          device.isOn = false;
          break;
        case 'toggle':
          device.isOn = !device.isOn;
          break;
        case 'setBrightness':
          if (device.type === 'light') {
            device.settings.brightness = value;
          }
          break;
        default:
          return Promise.resolve();
      }
      
      device.lastSeen = new Date();
      await device.save();
      
      // Send MQTT command
      mqttService.publish(`devices/${device.deviceId}/control`, {
        command: action,
        value,
        timestamp: new Date(),
        source: 'web',
      });
      
      // Emit update
      emitDeviceUpdate(device, 'device.updated');
      
      return device;
    });
    
    const updatedDevices = await Promise.all(updatePromises);
    
    // Create bulk log entry
    await SecurityLog.create({
      user: req.user.id,
      eventType: 'maintenance',
      severity: 'low',
      details: {
        description: `Bulk ${action} action performed on ${devices.length} devices`,
        value: action,
      },
      source: {
        type: 'manual',
      },
    });
    
    res.status(200).json({
      status: 'success',
      data: {
        count: updatedDevices.length,
        devices: updatedDevices,
        message: `Bulk action completed on ${updatedDevices.length} devices`,
      },
    });
  } catch (error) {
    logger.error('Bulk control error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error performing bulk action',
    });
  }
};

// @desc    Sync device status (for IoT devices to report status)
// @route   POST /api/devices/:id/sync
// @access  Public (authenticated via device token)
exports.syncDevice = async (req, res) => {
  try {
    const { deviceId, status, values, firmware } = req.body;
    
    // In production, you would authenticate via device token
    // For now, we'll use deviceId
    const device = await Device.findOne({ deviceId });
    
    if (!device) {
      return res.status(404).json({
        status: 'error',
        message: 'Device not found',
      });
    }
    
    // Update device
    if (status) device.status = status;
    if (values) device.values = { ...device.values, ...values };
    if (firmware) device.firmware = firmware;
    
    device.lastSeen = new Date();
    await device.save();
    
    // Create energy log if power data provided
    if (values && values.power !== undefined) {
      await EnergyLog.create({
        device: device._id,
        user: device.user,
        room: device.room,
        measurements: {
          power: values.power,
          energy: (values.power || 0) / 1000, // Convert to kWh
        },
        cost: {
          rate: 0.12,
          amount: (values.power || 0) * 0.12 / 1000,
        },
        source: 'device',
      });
    }
    
    // Create security log if security event
    if (values && (values.motion || values.contact)) {
      await SecurityLog.create({
        user: device.user,
        device: device._id,
        room: device.room,
        eventType: values.motion ? 'motion' : 'door_open',
        severity: 'medium',
        details: {
          description: values.motion ? 'Motion detected' : 'Contact changed',
          value: values.motion || values.contact,
        },
        source: {
          type: 'device',
        },
      });
    }
    
    // Emit real-time update
    emitDeviceUpdate(device, 'device.synced');
    
    res.status(200).json({
      status: 'success',
      data: {
        device,
        message: 'Device synced successfully',
      },
    });
  } catch (error) {
    logger.error('Sync device error:', error);
    res.status(500).json({
      status: 'error',
      message: 'Error syncing device',
    });
  }
};