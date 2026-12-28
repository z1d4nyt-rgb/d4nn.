import { describe, expect, it } from 'vitest';
import {
  generateSessionToken,
  keyMatches,
  parseCookies,
  sha256Hex,
} from '../server/auth.js';
import { loadConfig, validateConfig } from '../server/config.js';

describe('loadConfig / validateConfig', () => {
  it('uses safe development defaults', () => {
    const config = loadConfig({});
    expect(config).toMatchObject({
      nodeEnv: 'development',
      isProduction: false,
      port: 8787,
      adminKey: 'd4nn-admin',
      siteUrl: 'http://localhost:8787',
      dbPath: undefined,
    });
    expect(validateConfig(config)).toEqual([]);
  });

  it('accepts a production config with a strong key and clean site URL', () => {
    const config = loadConfig({
      NODE_ENV: 'production',
      ADMIN_KEY: 'a-very-strong-admin-key',
      PORT: '3000',
      SITE_URL: 'https://d4nn.dev///',
      DB_PATH: '/data/portfolio.db',
    });
    expect(config).toMatchObject({
      isProduction: true,
      port: 3000,
      adminKey: 'a-very-strong-admin-key',
      siteUrl: 'https://d4nn.dev',
      dbPath: '/data/portfolio.db',
    });
    expect(validateConfig(config)).toEqual([]);
  });

  it('fails fast in production when ADMIN_KEY is missing', () => {
    const config = loadConfig({ NODE_ENV: 'production' });
    expect(config.adminKey).toBe('');
    const issues = validateConfig(config);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toContain('ADMIN_KEY wajib diisi');
  });

  it('rejects the default or a short ADMIN_KEY in production', () => {
    const defaultIssues = validateConfig(
      loadConfig({ NODE_ENV: 'production', ADMIN_KEY: 'd4nn-admin' }),
    );
    expect(defaultIssues.join(' ')).toContain('default "d4nn-admin"');

    const shortIssues = validateConfig(
      loadConfig({ NODE_ENV: 'production', ADMIN_KEY: 'pendek' }),
    );
    expect(shortIssues.join(' ')).toContain('minimal 8 karakter');
  });

  it('rejects malformed SITE_URL values', () => {
    for (const siteUrl of ['ftp://d4nn.dev', 'd4nn.dev', 'javascript:alert(1)']) {
      const config = loadConfig({ NODE_ENV: 'production', ADMIN_KEY: 'a-very-strong-key', SITE_URL: siteUrl });
      expect(validateConfig(config).join(' ')).toContain('SITE_URL');
    }
  });
});

describe('auth helpers', () => {
  it('sha256Hex returns the known SHA-256 vector', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('keyMatches compares keys and rejects empty or non-string input', () => {
    expect(keyMatches('secret-key', 'secret-key')).toBe(true);
    expect(keyMatches('secret-key', 'secret-kez')).toBe(false);
    expect(keyMatches('', '')).toBe(false);
    expect(keyMatches('', 'secret')).toBe(false);
    expect(keyMatches(12345, '12345')).toBe(false);
    expect(keyMatches('secret', undefined)).toBe(false);
  });

  it('generateSessionToken produces unique 256-bit base64url tokens', () => {
    const a = generateSessionToken();
    const b = generateSessionToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
    expect(sha256Hex(a)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('parseCookies decodes cookie pairs and tolerates malformed values', () => {
    expect(parseCookies('a=1; d4nn_admin=abc%3Ddef; flag')).toEqual({
      a: '1',
      d4nn_admin: 'abc=def',
    });
    expect(parseCookies('')).toEqual({});
    expect(parseCookies(undefined)).toEqual({});
    expect(parseCookies('x=%E0%A4%A')).toEqual({ x: '%E0%A4%A' });
  });
});
