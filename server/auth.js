import crypto from 'node:crypto';

export const SESSION_COOKIE = 'd4nn_admin';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const ADMIN_HEADER = 'x-requested-with';
export const ADMIN_HEADER_VALUE = 'd4nn-admin';

export function sha256Hex(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

function sha256Buffer(value) {
  return crypto.createHash('sha256').update(String(value)).digest();
}

export function keyMatches(candidate, adminKey) {
  if (typeof candidate !== 'string' || candidate.length === 0) return false;
  if (typeof adminKey !== 'string' || adminKey.length === 0) return false;
  return crypto.timingSafeEqual(sha256Buffer(candidate), sha256Buffer(adminKey));
}

export function generateSessionToken() {
  return crypto.randomBytes(32).toString('base64url');
}

export function parseCookies(header) {
  const out = {};
  if (typeof header !== 'string' || header.length === 0) return out;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    const name = part.slice(0, index).trim();
    if (!name) continue;
    const raw = part.slice(index + 1).trim();
    try {
      out[name] = decodeURIComponent(raw);
    } catch {
      out[name] = raw;
    }
  }
  return out;
}

export function isSecureRequest(req) {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return Boolean(req.secure);
}

function cookieOptions(req) {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureRequest(req),
    path: '/api/admin',
  };
}

export function setSessionCookie(req, res, token) {
  res.cookie(SESSION_COOKIE, token, {
    ...cookieOptions(req),
    maxAge: SESSION_TTL_MS,
  });
}

export function clearSessionCookie(req, res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions(req));
}

export function startSession(req, res, store) {
  const token = generateSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  store.createSession(sha256Hex(token), expiresAt);
  setSessionCookie(req, res, token);
  return expiresAt;
}

export function readSessionHash(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;
  return sha256Hex(token);
}

export function requireAdmin(store) {
  return (req, res, next) => {
    const hash = readSessionHash(req);
    if (!hash) {
      return res.status(401).json({ error: 'Sesi admin tidak ditemukan. Silakan masuk kembali.' });
    }
    const session = store.getSession(hash);
    if (!session) {
      clearSessionCookie(req, res);
      return res.status(401).json({ error: 'Sesi admin sudah berakhir. Silakan masuk kembali.' });
    }
    req.adminSessionHash = hash;
    next();
  };
}

/** Custom header check for state-changing admin requests (CSRF defense in depth). */
export function requireAdminHeader(req, res, next) {
  const value = req.get(ADMIN_HEADER);
  if (value !== ADMIN_HEADER_VALUE) {
    return res.status(403).json({ error: 'Permintaan admin tidak valid.' });
  }
  next();
}
