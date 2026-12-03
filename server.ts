import express from 'express';
import http from 'http';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';

dotenv.config();

const currentFilename =
  typeof __filename !== 'undefined'
    ? __filename
    : typeof import.meta?.url === 'string'
    ? fileURLToPath(import.meta.url)
    : '';
const currentDirname =
  typeof __dirname !== 'undefined'
    ? __dirname
    : currentFilename
    ? path.dirname(currentFilename)
    : process.cwd();

const EXEC_ACCOUNT_ID = 'mstraders2011';
const EXEC_COOKIE_NAME = 'mst_exec_session';
const OP_COOKIE_NAME = 'mst_op_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const EXEC_PASSWORD_SALT =
  process.env.MSTRADERS_EXEC_PASSWORD_SALT || 'f69805a4ec5743776ee87416b96af562';
const EXEC_PASSWORD_HASH =
  process.env.MSTRADERS_EXEC_PASSWORD_HASH ||
  '7358b8415350bce1ffdef10fe42123d154904688fc04879fbbb926789ea9b8271d804ef3f53a3b8811033a71c428724609746e0fc1d1971be3f514fb5e8d17a6';

const SESSION_SECRET =
  process.env.MST_SESSION_SECRET ||
  crypto.createHash('sha256').update(`mst-session:${EXEC_PASSWORD_HASH}`).digest('hex');

const DEFAULT_OPERATOR_DIGESTS: Record<string, { salt: string; hash: string }> = {
  'OP-SHIVANNA': {
    salt: '5dcd9070ccb65abe0c6d4f7681bb50c4',
    hash: '4d8004792e3dd4ddbaaf6f91450e0f6ebc75a6460e7cf95113df00eeb395989f0a6277bdd13a1d571686d13fd05a202dafc6252b37f88cc6fce2114ccc563db2',
  },
  'OP-MOULEESHWAR': {
    salt: '36c0350a1d8231412fc82ea9923be5cd',
    hash: 'b971d98241d0605e0eef0ccf7a72f2893d0292df4d079ef704548e264e2ac3abefe9d1ffe6e950448cbf276ed8d8d0fda5a52321f1b5475cdfe5554a97e72cac',
  },
  'OP-GOUTHAM': {
    salt: '45c71dd62460594afecf9cec1c61d80f',
    hash: '597e38ebaf37c85b371e56c33a456dc3ccf9442642671550322751f997afc13c73d0ccdc73c8f0efd1509c588019a55951fd301f4701d0d1ea6ab51760248be0',
  },
  'OP-ADIL': {
    salt: '56e668d3ddc5e4e9ac771331c452888c',
    hash: '8d096b39ada46ae9a15be71dd31b19f220eec0d3fae28ba5cbd4fd12155238968bc9682cc2201fe7138a2a199e97014dec8c8b875fbb26db3a54866d506e066f',
  },
};

interface SessionTokenPayload {
  typ: 'exec' | 'op';
  sub: string;
  name: string;
  role: 'owner' | 'office';
  designation: string;
  isSuperAdmin?: boolean;
  exp: number;
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

function getSessionCookieOptions(req: express.Request, maxAgeMs?: number): express.CookieOptions {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  return {
    httpOnly: true,
    sameSite: isHttps ? 'none' : 'lax',
    secure: Boolean(isHttps),
    ...(isHttps ? { partitioned: true } : {}),
    path: '/',
    ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
  };
}

function isValidCsrfRequest(req: express.Request): boolean {
  const requestedWith = req.headers['x-requested-with'];
  if (requestedWith !== 'MST-Client') {
    return false;
  }
  const origin = req.headers.origin;
  if (typeof origin === 'string' && origin.length > 0) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      const rawHost = req.headers['x-forwarded-host'] || req.headers.host || '';
      const expectedHost = String(Array.isArray(rawHost) ? rawHost[0] : rawHost)
        .split(',')[0]
        .trim()
        .toLowerCase();
      if (expectedHost && originHost !== expectedHost) {
        return false;
      }
    } catch {
      return false;
    }
  }
  return true;
}

function signSessionToken(payloadObj: SessionTokenPayload): string {
  const payload = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(
  token: string | undefined,
  expectedType: 'exec' | 'op'
): { valid: boolean; payload?: SessionTokenPayload } {
  if (!token || typeof token !== 'string') return { valid: false };
  const parts = token.split('.');
  if (parts.length !== 2) return { valid: false };
  const [payload, sig] = parts;
  if (!payload || !sig) return { valid: false };
  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return { valid: false };
  }
  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8')
    ) as SessionTokenPayload;
    if (
      decoded.typ !== expectedType ||
      typeof decoded.sub !== 'string' ||
      !decoded.exp ||
      Date.now() > decoded.exp
    ) {
      return { valid: false };
    }
    if (expectedType === 'exec' && decoded.sub !== EXEC_ACCOUNT_ID) {
      return { valid: false };
    }
    return { valid: true, payload: decoded };
  } catch {
    return { valid: false };
  }
}

function verifyScryptPassword(plainPassword: string, salt: string, expectedHex: string): boolean {
  if (!plainPassword || !salt || !expectedHex || !/^[a-f0-9]+$/i.test(expectedHex)) {
    return false;
  }
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (expectedBuf.length === 0) return false;
  const derivedBuf = crypto.scryptSync(plainPassword, salt, expectedBuf.length);
  if (derivedBuf.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, expectedBuf);
}

function verifyExecutivePassword(plainPassword: string): boolean {
  return verifyScryptPassword(plainPassword, EXEC_PASSWORD_SALT, EXEC_PASSWORD_HASH);
}

function buildExecutiveProfile() {
  return {
    id: 'MST-EXECUTIVE',
    name: 'MST Executive',
    role: 'owner' as const,
    designation: 'Senior Admin & P&L Access',
    loginAccountId: 'mstraders2011' as const,
    canViewProfitLoss: true,
  };
}

function buildOperatorProfile(payload: SessionTokenPayload) {
  return {
    id: payload.sub,
    name: payload.name,
    role: payload.role,
    designation: payload.designation,
    loginAccountId: 'mst2011' as const,
    canViewProfitLoss: false,
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '10mb' }));

  // Health check endpoint for Electron & Cloud/Render readiness probes
  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      app: 'MST Billing',
      mandi: 'Sri Manjunathaswamy Traders (MST) - Srinivasapur APMC Yard',
      timestamp: new Date().toISOString(),
    });
  });

  app.post('/api/auth/executive-login', (req, res) => {
    if (!isValidCsrfRequest(req)) {
      res.status(403).json({ success: false, error: 'Invalid request origin.' });
      return;
    }

    const body = req.body as { username?: unknown; password?: unknown } | undefined;
    const rawUser = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const rawPass = typeof body?.password === 'string' ? body.password.trim() : '';

    if (rawUser !== EXEC_ACCOUNT_ID || !rawPass) {
      res.status(401).json({ success: false, error: 'Invalid credentials. Please try again.' });
      return;
    }

    if (!verifyExecutivePassword(rawPass)) {
      res.status(401).json({ success: false, error: 'Incorrect password. Please try again.' });
      return;
    }

    const expMs = Date.now() + SESSION_TTL_MS;
    const token = signSessionToken({
      typ: 'exec',
      sub: EXEC_ACCOUNT_ID,
      name: 'MST Executive',
      role: 'owner',
      designation: 'Senior Admin & P&L Access',
      isSuperAdmin: true,
      exp: expMs,
    });

    res.clearCookie(OP_COOKIE_NAME, getSessionCookieOptions(req));
    res.cookie(EXEC_COOKIE_NAME, token, getSessionCookieOptions(req, SESSION_TTL_MS));

    res.status(200).json({
      success: true,
      user: buildExecutiveProfile(),
    });
  });

  app.post('/api/auth/operator-login', (req, res) => {
    if (!isValidCsrfRequest(req)) {
      res.status(403).json({ success: false, error: 'Invalid request origin.' });
      return;
    }

    const body = req.body as
      | {
          operatorId?: unknown;
          name?: unknown;
          role?: unknown;
          designation?: unknown;
          password?: unknown;
          passwordSalt?: unknown;
          passwordHash?: unknown;
          legacyPassword?: unknown;
          isSuperAdmin?: unknown;
        }
      | undefined;

    const operatorId = typeof body?.operatorId === 'string' ? body.operatorId.trim() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const role = body?.role === 'owner' || body?.role === 'office' ? body.role : null;
    const designation =
      typeof body?.designation === 'string' && body.designation.trim()
        ? body.designation.trim()
        : 'MST Operator';
    const rawPass = typeof body?.password === 'string' ? body.password.trim() : '';
    const passwordSalt = typeof body?.passwordSalt === 'string' ? body.passwordSalt.trim() : '';
    const passwordHash = typeof body?.passwordHash === 'string' ? body.passwordHash.trim() : '';
    const legacyPassword =
      typeof body?.legacyPassword === 'string' ? body.legacyPassword.trim() : '';
    const isSuperAdmin = false;

    if (!operatorId || !name || !role || !rawPass) {
      res.status(400).json({ success: false, error: 'Invalid operator login request.' });
      return;
    }

    let passwordMatches = false;
    if (passwordSalt && passwordHash) {
      passwordMatches = verifyScryptPassword(rawPass, passwordSalt, passwordHash);
    } else if (DEFAULT_OPERATOR_DIGESTS[operatorId]) {
      const def = DEFAULT_OPERATOR_DIGESTS[operatorId];
      passwordMatches = verifyScryptPassword(rawPass, def.salt, def.hash);
    } else if (legacyPassword) {
      const a = Buffer.from(rawPass, 'utf8');
      const b = Buffer.from(legacyPassword, 'utf8');
      passwordMatches = a.length === b.length && crypto.timingSafeEqual(a, b);
    }

    if (!passwordMatches) {
      res.status(401).json({
        success: false,
        error: `Incorrect password for ${name}. For password assistance, please contact Senior Admin (mstraders2011).`,
      });
      return;
    }

    const expMs = Date.now() + SESSION_TTL_MS;
    const tokenPayload: SessionTokenPayload = {
      typ: 'op',
      sub: operatorId,
      name,
      role,
      designation,
      isSuperAdmin,
      exp: expMs,
    };
    const token = signSessionToken(tokenPayload);

    res.clearCookie(EXEC_COOKIE_NAME, getSessionCookieOptions(req));
    res.cookie(OP_COOKIE_NAME, token, getSessionCookieOptions(req, SESSION_TTL_MS));

    res.status(200).json({
      success: true,
      user: buildOperatorProfile(tokenPayload),
    });
  });

  app.post('/api/auth/hash-password', (req, res) => {
    if (!isValidCsrfRequest(req)) {
      res.status(403).json({ success: false, error: 'Invalid request origin.' });
      return;
    }

    const cookies = parseCookies(req.headers.cookie);
    const execCheck = verifySessionToken(cookies[EXEC_COOKIE_NAME], 'exec');
    if (
      !execCheck.valid ||
      !execCheck.payload ||
      execCheck.payload.sub !== EXEC_ACCOUNT_ID
    ) {
      res.status(403).json({
        success: false,
        error: 'Access Denied: Only Senior Admin (mstraders2011) can create or update operator passwords.',
      });
      return;
    }

    const body = req.body as { newPassword?: unknown } | undefined;
    const rawNewPass = typeof body?.newPassword === 'string' ? body.newPassword.trim() : '';
    if (!rawNewPass || rawNewPass.length > 128) {
      res.status(400).json({ success: false, error: 'Please enter a valid password.' });
      return;
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(rawNewPass, salt, 64).toString('hex');

    res.status(200).json({
      success: true,
      salt,
      hash,
    });
  });

  const handleGetSession = (req: express.Request, res: express.Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const execCheck = verifySessionToken(cookies[EXEC_COOKIE_NAME], 'exec');
    if (execCheck.valid) {
      res.status(200).json({
        authenticated: true,
        user: buildExecutiveProfile(),
      });
      return;
    }

    const opCheck = verifySessionToken(cookies[OP_COOKIE_NAME], 'op');
    if (opCheck.valid && opCheck.payload) {
      res.status(200).json({
        authenticated: true,
        user: buildOperatorProfile(opCheck.payload),
      });
      return;
    }

    res.status(200).json({ authenticated: false });
  };

  app.get('/api/auth/session', handleGetSession);
  app.get('/api/auth/executive-session', handleGetSession);

  const handleLogout = (req: express.Request, res: express.Response) => {
    if (!isValidCsrfRequest(req)) {
      res.status(403).json({ success: false, error: 'Invalid request origin.' });
      return;
    }
    const opts = getSessionCookieOptions(req);
    res.clearCookie(EXEC_COOKIE_NAME, opts);
    res.clearCookie(OP_COOKIE_NAME, opts);
    res.status(200).json({ success: true });
  };

  app.post('/api/auth/logout', handleLogout);
  app.post('/api/auth/executive-logout', handleLogout);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const cwdDist = path.join(process.cwd(), 'dist');
    const localDist = path.join(currentDirname, 'dist');
    const distPath = fs.existsSync(path.join(cwdDist, 'index.html'))
      ? cwdDist
      : fs.existsSync(path.join(localDist, 'index.html'))
      ? localDist
      : fs.existsSync(path.join(currentDirname, 'index.html'))
      ? currentDirname
      : cwdDist;
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      if (req.path.startsWith('/assets/')) {
        res.status(404).end();
        return;
      }
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`MST Billing Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start MST Billing server:', err);
  process.exit(1);
});
