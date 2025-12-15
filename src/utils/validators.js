const Joi = require('joi');

exports.validateUser = (data) => {
  const schema = Joi.object({
    username: Joi.string().min(3).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(6).required()
  });
  
  return schema.validate(data);
};

exports.validateDevice = (data) => {
  const schema = Joi.object({
    name: Joi.string().required(),
    type: Joi.string().valid('light', 'thermostat', 'lock', 'camera', 'sensor', 'switch', 'outlet').required(),
    roomId: Joi.string().required()
  });
  
  return schema.validate(data);
};

exports.validateRoom = (data) => {
  const schema = Joi.object({
    name: Joi.string().required(),
    type: Joi.string().valid('living_room', 'bedroom', 'kitchen', 'bathroom', 'office', 'garage', 'other').required()
  });
  
  return schema.validate(data);
};