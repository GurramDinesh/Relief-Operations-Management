import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import apiRouter from './routes/api.js';
import dataStore from './services/dataStore.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function buildCorsOptions() {
  const configured = process.env.CORS_ORIGIN?.trim();
  if (configured) {
    const allowlist = configured.split(',').map((o) => o.trim()).filter(Boolean);
    return {
      origin(origin, callback) {
        // Allow same-origin / server-to-server requests with no Origin header
        if (!origin || allowlist.includes(origin)) {
          return callback(null, true);
        }
        const err = new Error('Origin not allowed by CORS policy');
        err.statusCode = 403;
        return callback(err);
      },
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      credentials: false,
    };
  }

  // In production without CORS_ORIGIN, restrict to same-origin (no cross-origin reflection)
  if (process.env.NODE_ENV === 'production') {
    return {
      origin: false,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      credentials: false,
    };
  }

  // In local development, allow Vite dev server & local Express origin
  const devAllowlist = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:8080'];
  return {
    origin(origin, callback) {
      if (!origin || devAllowlist.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    credentials: false,
  };
}

export function createApp({ serveStatic = true } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers with strict CSP compatible with Vite production assets
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
          fontSrc: ["'self'", 'data:'],
          connectSrc: ["'self'"],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          frameAncestors: ["'none'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: process.env.FORCE_HTTPS === 'true' ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
    })
  );

  // CORS configuration
  app.use(cors(buildCorsOptions()));

  // Body parsing with strict size cap
  app.use(express.json({ limit: '256kb' }));

  // Reject non-object JSON payloads on write endpoints to prevent prototype/type confusion
  app.use('/api', (req, res, next) => {
    if (['POST', 'PUT', 'PATCH'].includes(req.method) && req.body !== undefined) {
      if (typeof req.body !== 'object' || req.body === null || Array.isArray(req.body)) {
        return res.status(400).json({
          success: false,
          error: 'Request payload must be a JSON object.',
        });
      }
    }
    return next();
  });

  // Safe lazy initialization for serverless cold starts
  app.use('/api', async (_req, _res, next) => {
    try {
      await dataStore.ensureInitialized();
      return next();
    } catch (err) {
      return next(err);
    }
  });

  // General API rate limit + stricter rate limit for compute/agent/mutation bursts
  const apiLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Too many requests, please wait a moment before retrying.',
    },
  });
  const computeLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: 60,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      success: false,
      error: 'Rate limit exceeded for compute/agent operations. Please wait briefly.',
    },
  });

  app.use('/api', apiLimiter);
  app.use('/api/agents', computeLimiter);
  app.use('/api/demo', computeLimiter);
  app.use('/api/routes/optimize', computeLimiter);

  // API endpoints
  app.use('/api', apiRouter);

  // Serve production frontend build when enabled (local & Cloud Run; Vercel uses static CDN)
  const clientDistPath = path.resolve(__dirname, '..', 'client', 'dist');
  if (serveStatic && fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) return next();
      return res.sendFile(path.join(clientDistPath, 'index.html'));
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
