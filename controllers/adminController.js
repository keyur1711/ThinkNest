const Admin = require('../models/Admin');
const jwt = require('jsonwebtoken');

const generateToken = (id) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set in .env');
  }
  return jwt.sign({ id }, secret, { expiresIn: '7d' });
};

const registerAdmin = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email, and password',
      });
    }

    // Security check: protect admin registration
    const existingAdminsCount = await Admin.countDocuments();
    const configuredKey = process.env.ADMIN_REGISTER_KEY;
    const providedKey = req.body.adminSecret || req.headers['x-admin-key'];

    if (existingAdminsCount > 0) {
      if (!configuredKey) {
        return res.status(403).json({
          success: false,
          message: 'Admin registration is closed. An admin account already exists. Set ADMIN_REGISTER_KEY in your server environment to authorize additional registrations.',
        });
      }
      if (providedKey !== configuredKey) {
        return res.status(403).json({
          success: false,
          message: 'Invalid admin registration secret key',
        });
      }
    } else if (configuredKey && providedKey !== configuredKey) {
      return res.status(403).json({
        success: false,
        message: 'Invalid admin registration secret key',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existingAdmin = await Admin.exists({ email: normalizedEmail });
    if (existingAdmin) {
      return res.status(400).json({
        success: false,
        message: 'Admin with this email already exists',
      });
    }

    const admin = await Admin.create({ name, email: normalizedEmail, password });

    res.status(201).json({
      success: true,
      message: 'Admin registered successfully',
      data: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error registering admin',
      error: error.message || String(error),
    });
  }
};

const loginAdmin = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const admin = await Admin.findOne({ email: normalizedEmail }).select('+password');
    if (!admin) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const isMatch = await admin.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = generateToken(admin._id);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      data: {
        _id: admin._id,
        name: admin.name,
        email: admin.email,
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Error logging in',
      error: error.message || String(error),
    });
  }
};

module.exports = {
  registerAdmin,
  loginAdmin,
};
