const mongoose = require('mongoose');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validate route parameters that must be valid MongoDB ObjectIds.
 */
const validateObjectIdParam = (...paramNames) => (req, res, next) => {
  for (const param of paramNames) {
    const value = req.params[param];
    if (!mongoose.Types.ObjectId.isValid(value)) {
      return res.status(400).json({ message: `Invalid ${param} format` });
    }
  }
  next();
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);

const isValidEmail = (email) =>
  typeof email === 'string' && EMAIL_REGEX.test(email.trim());

module.exports = {
  validateObjectIdParam,
  isValidObjectId,
  isValidEmail,
};
