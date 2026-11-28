const express = require('express');
const logController = require('../controllers/logController');

const router = express.Router();

//Listed master logs with pagination, filtering and search
router.get('/', (req, res, next) => logController.getLogs(req, res, next));

//Listed single master log details by MongoDB ID
router.get('/:id', (req, res, next) => logController.getLogById(req, res, next));

module.exports = router;
