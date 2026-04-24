import { describe, it, expect } from 'vitest';
import { SECRET_PATTERNS } from '../patterns.js';
import type { SecretPattern } from '../patterns.js';

function getPattern(id: string): SecretPattern {
  const p = SECRET_PATTERNS.find((pat) => pat.id === id);
  if (!p) throw new Error(`Pattern '${id}' not found in SECRET_PATTERNS`);
  return p;
}

describe('SECRET_PATTERNS', () => {
  it('has at least 120 patterns', () => {
    expect(SECRET_PATTERNS.length).toBeGreaterThanOrEqual(120);
  });

  it('all patterns have valid confidence values', () => {
    for (const p of SECRET_PATTERNS) {
      expect(['high', 'medium']).toContain(p.confidence);
    }
  });

  it('all patterns have non-empty id, name, and a RegExp', () => {
    for (const p of SECRET_PATTERNS) {
      expect(p.id.length).toBeGreaterThan(0);
      expect(p.name.length).toBeGreaterThan(0);
      expect(p.regex).toBeInstanceOf(RegExp);
    }
  });

  it('all pattern ids are unique', () => {
    const ids = SECRET_PATTERNS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  // ── OpenAI ──────────────────────────────────────────────────────────────

  describe('openai-key', () => {
    it('matches a real OpenAI API key format (sk- + 48 alphanumeric)', () => {
      const { regex } = getPattern('openai-key');
      // 48 alphanumeric chars after "sk-"
      // 48 chars after "sk-": 26 lowercase + 19 uppercase + 3 digits = 48
      expect(regex.test('sk-abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRS123')).toBe(true);
    });
    it('does not match a placeholder that is too short', () => {
      const { regex } = getPattern('openai-key');
      expect(regex.test('sk-notreal')).toBe(false);
    });
  });

  // ── Anthropic ───────────────────────────────────────────────────────────

  describe('anthropic-key', () => {
    it('matches a real Anthropic API key format (sk-ant- + 90+ chars)', () => {
      const { regex } = getPattern('anthropic-key');
      expect(regex.test('sk-ant-' + 'a'.repeat(90))).toBe(true);
    });
    it('does not match a short placeholder', () => {
      const { regex } = getPattern('anthropic-key');
      expect(regex.test('sk-ant-fake')).toBe(false);
    });
  });

  // ── Stripe ──────────────────────────────────────────────────────────────

  describe('stripe-secret-key', () => {
    it('matches Stripe live secret key', () => {
      const { regex } = getPattern('stripe-secret-key');
      expect(regex.test(`sk_live_${'a'.repeat(32)}`)).toBe(true);
    });
    it('matches Stripe test secret key', () => {
      const { regex } = getPattern('stripe-secret-key');
      expect(regex.test(`sk_test_${'a'.repeat(32)}`)).toBe(true);
    });
    it('does not match a too-short value', () => {
      const { regex } = getPattern('stripe-secret-key');
      expect(regex.test('sk_live_short')).toBe(false);
    });
  });

  describe('stripe-publishable-live', () => {
    it('matches Stripe live publishable key', () => {
      const { regex } = getPattern('stripe-publishable-live');
      expect(regex.test(`pk_live_${'a'.repeat(32)}`)).toBe(true);
    });
    it('does not match a test publishable key', () => {
      const { regex } = getPattern('stripe-publishable-live');
      expect(regex.test('pk_test_abcdefghijklmnopqrstuvwxyz1')).toBe(false);
    });
  });

  describe('stripe-webhook-secret', () => {
    it('matches a Stripe webhook signing secret', () => {
      const { regex } = getPattern('stripe-webhook-secret');
      expect(regex.test(`whsec_${'a'.repeat(36)}`)).toBe(true);
    });
    it('does not match a short value', () => {
      const { regex } = getPattern('stripe-webhook-secret');
      expect(regex.test('whsec_short')).toBe(false);
    });
  });

  // ── GitHub ──────────────────────────────────────────────────────────────

  describe('gh-pat', () => {
    it('matches a valid GitHub PAT (ghp_ + 36 alphanumeric)', () => {
      const { regex } = getPattern('gh-pat');
      expect(regex.test(`ghp_${'a'.repeat(36)}`)).toBe(true);
    });
    it('does not match a too-short placeholder', () => {
      const { regex } = getPattern('gh-pat');
      expect(regex.test('ghp_fake')).toBe(false);
    });
    it('does not match a value with underscores after the prefix', () => {
      const { regex } = getPattern('gh-pat');
      expect(regex.test('ghp_YOUR_FAKE_TOKEN_HERE_PLACEHOLDER')).toBe(false);
    });
  });

  describe('gh-oauth-token', () => {
    it('matches a GitHub OAuth token', () => {
      const { regex } = getPattern('gh-oauth-token');
      expect(regex.test(`gho_${'a'.repeat(36)}`)).toBe(true);
    });
    it('does not match wrong prefix', () => {
      const { regex } = getPattern('gh-oauth-token');
      expect(regex.test(`ghp_${'a'.repeat(36)}`)).toBe(false);
    });
  });

  // ── AWS ──────────────────────────────────────────────────────────────────

  describe('aws-access-key-id', () => {
    it('matches the canonical AWS access key format (AKIA + 16 uppercase chars)', () => {
      const { regex } = getPattern('aws-access-key-id');
      expect(regex.test('AKIAIOSFODNN7EXAMPLE')).toBe(true);
    });
    it('does not match a lowercase variant', () => {
      const { regex } = getPattern('aws-access-key-id');
      expect(regex.test('akiaiosfodnn7example')).toBe(false);
    });
    it('does not match a key that is too short', () => {
      const { regex } = getPattern('aws-access-key-id');
      expect(regex.test('AKIASHORT')).toBe(false);
    });
  });

  // ── GCP ──────────────────────────────────────────────────────────────────

  describe('gcp-api-key', () => {
    it('matches a GCP API key (AIza + 35 chars)', () => {
      const { regex } = getPattern('gcp-api-key');
      expect(regex.test('AIzaSyBxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx')).toBe(true);
    });
    it('does not match a short fake value', () => {
      const { regex } = getPattern('gcp-api-key');
      expect(regex.test('AIzaFAKE')).toBe(false);
    });
  });

  // ── SendGrid ────────────────────────────────────────────────────────────

  describe('sendgrid-key', () => {
    it('matches a real SendGrid API key format (SG. + 22 + . + 43)', () => {
      const { regex } = getPattern('sendgrid-key');
      // SG. + 22 chars . + 43 chars
      expect(
        regex.test(`SG.${'a'.repeat(22)}.${'A'.repeat(43)}`)
      ).toBe(true);
    });
    it('does not match a short value without the required segments', () => {
      const { regex } = getPattern('sendgrid-key');
      expect(regex.test('SG.tooshort')).toBe(false);
    });
  });

  // ── Slack ────────────────────────────────────────────────────────────────

  describe('slack-bot-token', () => {
    it('matches a valid Slack bot token', () => {
      const { regex } = getPattern('slack-bot-token');
      expect(regex.test(`xoxb-12345678901-12345678901-${'a'.repeat(24)}`)).toBe(true);
    });
    it('does not match a non-Slack string', () => {
      const { regex } = getPattern('slack-bot-token');
      expect(regex.test('not-a-slack-token-at-all')).toBe(false);
    });
  });

  describe('slack-webhook', () => {
    it('matches a Slack incoming webhook URL', () => {
      const { regex } = getPattern('slack-webhook');
      expect(
        regex.test(`https://hooks.slack.com/services/T00000000/B00000000/${'X'.repeat(24)}`)
      ).toBe(true);
    });
    it('does not match a generic HTTPS URL', () => {
      const { regex } = getPattern('slack-webhook');
      expect(regex.test('https://example.com/webhook')).toBe(false);
    });
  });

  // ── Private Keys ─────────────────────────────────────────────────────────

  describe('private-key-rsa', () => {
    it('matches an RSA private key PEM header', () => {
      const { regex } = getPattern('private-key-rsa');
      expect(regex.test('-----BEGIN RSA PRIVATE KEY-----')).toBe(true);
    });
    it('does not match an RSA public key header', () => {
      const { regex } = getPattern('private-key-rsa');
      expect(regex.test('-----BEGIN RSA PUBLIC KEY-----')).toBe(false);
    });
  });

  describe('private-key-openssh', () => {
    it('matches an OpenSSH private key header', () => {
      const { regex } = getPattern('private-key-openssh');
      expect(regex.test('-----BEGIN OPENSSH PRIVATE KEY-----')).toBe(true);
    });
  });

  // ── Database connections ─────────────────────────────────────────────────

  describe('mongodb-uri', () => {
    it('matches a MongoDB URI with embedded credentials', () => {
      const { regex } = getPattern('mongodb-uri');
      expect(regex.test('mongodb://admin:s3cr3tPass@cluster.host:27017/mydb')).toBe(true);
    });
    it('matches mongodb+srv format with credentials', () => {
      const { regex } = getPattern('mongodb-uri');
      expect(regex.test('mongodb+srv://user:pass@cluster.mongodb.net/db')).toBe(true);
    });
    it('does not match a localhost URI without credentials', () => {
      const { regex } = getPattern('mongodb-uri');
      expect(regex.test('mongodb://localhost:27017/mydb')).toBe(false);
    });
  });

  describe('postgres-uri', () => {
    it('matches a Postgres URI with embedded credentials', () => {
      const { regex } = getPattern('postgres-uri');
      expect(regex.test('postgresql://user:password@host:5432/db')).toBe(true);
    });
    it('does not match a URI without credentials', () => {
      const { regex } = getPattern('postgres-uri');
      expect(regex.test('postgresql://localhost:5432/db')).toBe(false);
    });
  });

  // ── npm token ────────────────────────────────────────────────────────────

  describe('npm-token', () => {
    it('matches an npm access token (npm_ + 36 chars)', () => {
      const { regex } = getPattern('npm-token');
      expect(regex.test('npm_aBcDeFgHiJkLmNoPqRsTuVwXyZ1234567890')).toBe(true);
    });
    it('does not match a short placeholder', () => {
      const { regex } = getPattern('npm-token');
      expect(regex.test('npm_short')).toBe(false);
    });
  });

  // ── Twilio ───────────────────────────────────────────────────────────────

  describe('twilio-account-sid', () => {
    it('matches a Twilio Account SID (AC + 32 hex)', () => {
      const { regex } = getPattern('twilio-account-sid');
      expect(regex.test(`AC${'a'.repeat(16)}${'0'.repeat(16)}`)).toBe(true);
    });
    it('does not match a too-short value', () => {
      const { regex } = getPattern('twilio-account-sid');
      expect(regex.test('ACshort')).toBe(false);
    });
  });

  // ── Okta ─────────────────────────────────────────────────────────────────

  describe('okta-api-token', () => {
    it('matches an Okta SSWS token', () => {
      const { regex } = getPattern('okta-api-token');
      expect(
        regex.test('SSWSaBcDeFgHiJkLmNoPqRsTuVwXyZ1234567890aBcDeFgHiJ')
      ).toBe(true);
    });
    it('does not match a short value', () => {
      const { regex } = getPattern('okta-api-token');
      expect(regex.test('SSWSshort')).toBe(false);
    });
  });

  // ── DigitalOcean ─────────────────────────────────────────────────────────

  describe('digitalocean-token', () => {
    it('matches a DigitalOcean PAT (dop_v1_ + 64 hex)', () => {
      const { regex } = getPattern('digitalocean-token');
      expect(regex.test('dop_v1_' + 'a'.repeat(64))).toBe(true);
    });
    it('does not match a short fake value', () => {
      const { regex } = getPattern('digitalocean-token');
      expect(regex.test('dop_v1_short')).toBe(false);
    });
  });
});
