const Room = require('../models/Room');
const Device = require('../models/Device');

exports.getAllRooms = async (req, res, next) => {
  try {
    const rooms = await Room.find({ user: req.user._id })
      .populate({
        path: 'devices',
        select: 'name type status isOn'
      })
      .sort({ name: 1 });
    res.json(rooms);
  } catch (error) {
    next(error);
  }
};

exports.getRoomById = async (req, res, next) => {
  try {
    const room = await Room.findOne({
      _id: req.params.id,
      user: req.user._id
    }).populate({
      path: 'devices',
      select: 'name type status isOn settings lastSeen'
    });
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    res.json(room);
  } catch (error) {
    next(error);
  }
};

exports.createRoom = async (req, res, next) => {
  try {
    const { name, type, settings } = req.body;
    const room = new Room({
      name,
      type: type || 'other',
      user: req.user._id,
      settings: settings || {}
    });
    await room.save();
    req.user.rooms.push(room._id);
    await req.user.save();
    res.status(201).json(room);
  } catch (error) {
    next(error);
  }
};

exports.updateRoom = async (req, res, next) => {
  try {
    const updates = req.body;
    const allowedUpdates = ['name', 'type', 'settings', 'temperature', 'humidity'];
    const filteredUpdates = Object.keys(updates)
      .filter(key => allowedUpdates.includes(key))
      .reduce((obj, key) => {
        obj[key] = updates[key];
        return obj;
      }, {});
    const room = await Room.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      filteredUpdates,
      { new: true, runValidators: true }
    ).populate('devices', 'name type status');
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    res.json(room);
  } catch (error) {
    next(error);
  }
};

exports.deleteRoom = async (req, res, next) => {
  try {
    const room = await Room.findOneAndDelete({
      _id: req.params.id,
      user: req.user._id
    });
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    await Device.deleteMany({ room: room._id, user: req.user._id });
    await req.user.updateOne({
      $pull: { rooms: room._id }
    });
    res.json({ message: 'Room and associated devices deleted' });
  } catch (error) {
    next(error);
  }
};

exports.getRoomDevices = async (req, res, next) => {
  try {
    const room = await Room.findOne({
      _id: req.params.id,
      user: req.user._id
    });
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    const devices = await Device.find({
      room: room._id,
      user: req.user._id
    }).select('name type status isOn settings lastSeen');
    res.json({
      room: room.name,
      deviceCount: devices.length,
      devices
    });
  } catch (error) {
    next(error);
  }
};

exports.updateRoomClimate = async (req, res, next) => {
  try {
    const { temperature, humidity } = req.body;
    const room = await Room.findOneAndUpdate(
      { _id: req.params.id, user: req.user._id },
      { 
        'temperature.current': temperature,
        'humidity': humidity 
      },
      { new: true }
    );
    if (!room) {
      return res.status(404).json({ error: 'Room not found' });
    }
    await Device.updateMany(
      { 
        room: room._id,
        user: req.user._id,
        type: 'thermostat'
      },
      { 
        'settings.temperature': temperature,
        lastSeen: new Date()
      }
    );
    res.json(room);
  } catch (error) {
    next(error);
  }
};