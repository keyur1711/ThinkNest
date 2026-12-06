const path = require('path');
const zlib = require('zlib');
const dotenv = require('dotenv');

// Load .env first, before any code that reads process.env
dotenv.config({ path: path.join(__dirname, '.env') });
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();
app.disable('x-powered-by');

app.use(express.json());

// CORS: allow frontend (set CLIENT_URL in production) or all origins in development
const corsOptions = {
  origin: process.env.CLIENT_URL || true,
  credentials: true,
  optionsSuccessStatus: 200,
};
app.use(cors(corsOptions));

// Lightweight gzip compression for JSON payloads >= 1 KB
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!/\bgzip\b/i.test(acceptEncoding)) {
    return next();
  }

  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (res.headersSent) return origJson(body);
    let jsonStr;
    try {
      jsonStr = JSON.stringify(body);
    } catch {
      return origJson(body);
    }

    const buf = Buffer.from(jsonStr, 'utf8');
    if (buf.length < 1024) {
      return origJson(body);
    }

    zlib.gzip(buf, (err, compressed) => {
      if (err || res.headersSent) {
        return origJson(body);
      }
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Length', compressed.length);
      return res.end(compressed);
    });
    return res;
  };

  return next();
});

const blogRoutes = require('./routes/blogRoutes');
const adminRoutes = require('./routes/adminRoutes');
const commentRoutes = require('./routes/commentRoutes');
const subscribeRoutes = require('./routes/subscribeRoutes');
const contactRoutes = require('./routes/contactRoutes');
const uploadRoutes = require('./routes/uploadRoutes');

app.use('/api/blogs', blogRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/comments', commentRoutes);
app.use('/api/subscribe', subscribeRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/upload', uploadRoutes);

app.get('/api/test', (req, res) => {
  res.json({ message: 'ThinkNest Backend Running Successfully' });
});

// Global error handler so errors return JSON (multer/upload errors → 400)
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  const isUploadError = err.code === 'LIMIT_FILE_SIZE' || err.message?.includes('image files');
  const status = isUploadError ? 400 : 500;
  res.status(status).json({
    success: false,
    message: isUploadError ? 'Upload error' : 'Internal server error',
    error: err.message || String(err),
  });
});

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
