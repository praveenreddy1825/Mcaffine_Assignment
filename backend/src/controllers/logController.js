const mongoose = require('mongoose');
const MasterLog = require('../models/MasterLog');

const VALID_CATEGORIES = ['product', 'collection', 'discount', 'theme', 'settings', 'other'];
const VALID_ACTIONS = ['created', 'updated', 'deleted'];
const VALID_SOURCES = ['webhook', 'simulated', 'external'];


//Controller for Activity Monitoring API's
class LogController {
  // Get /api/logs
  async getLogs(req, res, next) {
    try {
      const {
        page = 1,
        limit = 20,
        storeDomain,
        eventCategory,
        action,
        source,
        startDate,
        endDate,
        search,
      } = req.query;

      // Validating Pagination
      const pageNum = parseInt(page, 10);
      if (isNaN(pageNum) || pageNum < 1) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PAGINATION',
            message: "Query parameter 'page' must be a positive integer greater than or equal to 1.",
          },
        });
      }

      const limitNum = parseInt(limit, 10);
      if (isNaN(limitNum) || limitNum < 1 || limitNum > 100) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_PAGINATION',
            message: "Query parameter 'limit' must be an integer between 1 and 100.",
          },
        });
      }

      // Build MongoDB query filter using indexed keys
      const filter = {};

      if (storeDomain && typeof storeDomain === 'string' && storeDomain.trim() !== '') {
        filter.storeDomain = storeDomain.trim().toLowerCase();
      }

      if (eventCategory) {
        const cat = String(eventCategory).trim().toLowerCase();
        if (!VALID_CATEGORIES.includes(cat)) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_FILTER',
              message: `Query parameter 'eventCategory' must be one of: ${VALID_CATEGORIES.join(', ')}.`,
            },
          });
        }
        filter.eventCategory = cat;
      }

      if (action) {
        const act = String(action).trim().toLowerCase();
        if (!VALID_ACTIONS.includes(act)) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_FILTER',
              message: `Query parameter 'action' must be one of: ${VALID_ACTIONS.join(', ')}.`,
            },
          });
        }
        filter.action = act;
      }

      if (source) {
        const src = String(source).trim().toLowerCase();
        if (!VALID_SOURCES.includes(src)) {
          return res.status(400).json({
            success: false,
            error: {
              code: 'INVALID_FILTER',
              message: `Query parameter 'source' must be one of: ${VALID_SOURCES.join(', ')}.`,
            },
          });
        }
        filter.source = src;
      }

      // Date Range Validations
      if (startDate || endDate) {
        filter.occurredAt = {};
        if (startDate) {
          const start = new Date(startDate);
          if (isNaN(start.getTime())) {
            return res.status(400).json({
              success: false,
              error: {
                code: 'INVALID_DATE',
                message: "Query parameter 'startDate' must be a valid ISO 8601 date string.",
              },
            });
          }
          filter.occurredAt.$gte = start;
        }
        if (endDate) {
          const end = new Date(endDate);
          if (isNaN(end.getTime())) {
            return res.status(400).json({
              success: false,
              error: {
                code: 'INVALID_DATE',
                message: "Query parameter 'endDate' must be a valid ISO 8601 date string.",
              },
            });
          }
          filter.occurredAt.$lte = end;
        }
      }

      // Search across resourceTitle and resourceId
      if (search && typeof search === 'string' && search.trim() !== '') {
        const sanitizedSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        filter.$or = [
          { resourceTitle: { $regex: sanitizedSearch, $options: 'i' } },
          { resourceId: { $regex: sanitizedSearch, $options: 'i' } },
        ];
      }

      // Executing Optimized Database Query
      const skip = (pageNum - 1) * limitNum;

      const [logs, totalRecords] = await Promise.all([
        MasterLog.find(filter)
          .sort({ occurredAt: -1, _id: -1 })
          .skip(skip)
          .limit(limitNum)
          .lean(),
        MasterLog.countDocuments(filter),
      ]);

      const totalPages = Math.ceil(totalRecords / limitNum);

      return res.status(200).json({
        success: true,
        logs,
        pagination: {
          currentPage: pageNum,
          pageSize: limitNum,
          totalRecords,
          totalPages,
          hasNextPage: pageNum < totalPages,
          hasPreviousPage: pageNum > 1,
        },
      });
    } catch (err) {
      next(err);
    }
  }

  // Get /api/logs/:id
    async getLogById(req, res, next) {
    try {
      const { id } = req.params;

      // Validating MongoDB ObjectId format
      if (!id || !mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: "Parameter 'id' must be a valid 24-character hexadecimal MongoDB ObjectId.",
          },
        });
      }

      const log = await MasterLog.findById(id).lean();

      if (!log) {
        return res.status(404).json({
          success: false,
          error: {
            code: 'LOG_NOT_FOUND',
            message: `Master log event with ID '${id}' was not found.`,
          },
        });
      }

      return res.status(200).json({
        success: true,
        log,
      });
    } catch (err) {
      next(err);
    }
  }
}

module.exports = new LogController();
