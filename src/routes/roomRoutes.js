const express = require('express');
const router = express.Router();
const roomController = require('../controllers/roomController');
const { auth } = require('../middleware/auth');

router.get('/', auth, roomController.getAllRooms);
router.get('/:id', auth, roomController.getRoomById);
router.post('/', auth, roomController.createRoom);
router.put('/:id', auth, roomController.updateRoom);
router.delete('/:id', auth, roomController.deleteRoom);
router.get('/:id/devices', auth, roomController.getRoomDevices);
router.put('/:id/climate', auth, roomController.updateRoomClimate);

module.exports = router;