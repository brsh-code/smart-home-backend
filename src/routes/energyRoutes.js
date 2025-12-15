const express = require('express');
const router = express.Router();
const energyController = require('../controllers/energyController');
const { auth } = require('../middleware/auth');

router.get('/', auth, energyController.getEnergyUsage);
router.get('/device/:deviceId', auth, energyController.getDeviceEnergy);

module.exports = router;