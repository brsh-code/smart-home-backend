const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');
const { auth, isAdmin } = require('../middleware/auth');

router.get('/', auth, isAdmin, userController.getAllUsers);
router.get('/:id', auth, userController.getUserById);
router.put('/:id/role', auth, isAdmin, userController.updateUserRole);

module.exports = router;