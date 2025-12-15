const express = require('express');
const router = express.Router();
const automationController = require('../controllers/automationController');
const { auth } = require('../middleware/auth');

router.get('/', auth, automationController.getAllAutomations);
router.post('/', auth, automationController.createAutomation);
router.post('/:id/execute', auth, automationController.executeAutomation);

module.exports = router;