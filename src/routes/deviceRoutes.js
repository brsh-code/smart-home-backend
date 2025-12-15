const express = require('express');
const router = express.Router();
const deviceController = require('../controllers/deviceController');
const { auth } = require('../middleware/auth');

router.get('/', auth, deviceController.getAllDevices);
router.get('/:id', auth, deviceController.getDeviceById);
router.post('/', auth, deviceController.createDevice);
router.put('/:id', auth, deviceController.updateDevice);
router.delete('/:id', auth, deviceController.deleteDevice);
router.post('/:id/control', auth, deviceController.controlDevice);

module.exports = router;