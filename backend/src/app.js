import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import env from './config/env.js';
import { notFound, errorHandler, ApiError } from './middleware/errorHandler.js';

import authRoutes from './routes/auth.routes.js';
import productsRoutes from './routes/products.routes.js';
import salesRoutes from './routes/sales.routes.js';
import suppliersRoutes from './routes/suppliers.routes.js';
import restockRoutes from './routes/restock.routes.js';
import reportsRoutes from './routes/reports.routes.js';
import notificationsRoutes from './routes/notifications.routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '..', 'public');

const app = express();

// Behind a reverse proxy (nginx, a cloud load balancer, Render/Railway/Fly),
// every client otherwise shares one socket address, so the rate limiter would
// treat all users as one IP and lock them all out. TRUST_PROXY is the number of
// proxy hops in front of the app ("1" for a single nginx). It is opt-in because
// trusting X-Forwarded-For when nothing sets it would let a client spoof its IP
// and bypass the limiter entirely.
if (env.trustProxy !== null) {
  app.set('trust proxy', env.trustProxy);
}

// Product photos are served to clients on a different origin (Vite/Expo), so
// the default same-origin resource policy would make browsers refuse them.
// The browser app (Vite/Expo dev server) calls this API cross-origin, so the
// CSP must allow connect-src to the API ('self') plus the configured browser
// origins; helmet's default falls back to default-src 'self' and would block
// every API call, surfacing in the browser as a network error.
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: {
      useDefaults: true,
      directives: {
        ...helmet.contentSecurityPolicy.getDefaultDirectives(),
        'connect-src': ["'self'", ...env.corsOrigins],
        // Local dev runs plain http://localhost:<port> for the API + dev server;
        // upgrade-insecure-requests would rewrite these to https and break them.
        'upgrade-insecure-requests': null,
      },
    },
  })
);
// Bounded so a single oversized request cannot exhaust memory.
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Generated product photos are public assets. They contain no account data.
app.use(
  '/media',
  express.static(PUBLIC_DIR, {
    index: false,
    maxAge: '7d',
  })
);

app.use(
  cors((req, cb) => {
    const origin = req.headers.origin;

    // Allow non-browser clients (mobile, curl), which send no Origin header.
    if (!origin) return cb(null, { origin: true, credentials: true });

    // The built web client can be served from this same origin. Vite marks
    // its module/CSS tags with `crossorigin`, so even same-origin asset
    // requests carry an Origin header and must pass the CORS check; without
    // this the backend-served frontend renders blank. Compare hosts rather
    // than the full origin so a TLS-terminating proxy (where req.protocol may
    // still read "http") does not reject the app's own assets.
    let originHost = null;
    try {
      originHost = new URL(origin).host;
    } catch {
      originHost = null;
    }
    if (originHost && originHost === req.get('host')) {
      return cb(null, { origin: true, credentials: true });
    }

    // An empty CORS_ORIGINS means "unset", never "allow everything".
    // Reflecting an arbitrary origin with credentials would let any website
    // on the internet make authenticated calls to this API.
    if (env.corsOrigins.includes(origin)) {
      return cb(null, { origin: true, credentials: true });
    }

    // 403, not 500: a disallowed origin is a client-side rejection, and
    // errorHandler would otherwise log a stack trace on every attempt.
    return cb(new ApiError(403, 'Not allowed by CORS'));
  })
);

// Rate limiter for auth endpoints. Scoped per-route: login gets a tight budget
// because it is the only brute-forceable endpoint, while /me is called on app
// foreground and must never be able to lock a user out of logging in.
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts, please try again later' } },
});

const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: { message: 'Too many attempts, please try again later' } },
});

app.get('/api/health', (req, res) => res.json({ ok: true }));

// Mounted per-route rather than on the whole /api/auth prefix.
app.use('/api/auth/login', loginLimiter);
app.use('/api/auth/register', registerLimiter);
app.use('/api/auth', authRoutes);
app.use('/api/products', productsRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/suppliers', suppliersRoutes);
app.use('/api/restock', restockRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/notifications', notificationsRoutes);

// When the web client has been built (`npm run build` in frontend/), serve
// it from this origin too, so the backend alone is a complete, working
// website at http://localhost:<PORT>/ — no separate dev server required.
// The API and /media routes above take precedence; any other path falls
// back to index.html for client-side routing. Without a build the API
// behaves exactly as before (the Vite dev server on :3000 still works).
const FRONTEND_DIST = path.resolve(__dirname, '..', '..', 'frontend', 'dist');
const FRONTEND_INDEX = path.join(FRONTEND_DIST, 'index.html');
if (fs.existsSync(FRONTEND_INDEX)) {
  app.use(express.static(FRONTEND_DIST, { index: false, maxAge: '1d' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/') || req.path.startsWith('/media/')) return next();
    return res.sendFile(FRONTEND_INDEX);
  });
}

app.use(notFound);
app.use(errorHandler);

export default app;
