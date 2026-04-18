/** A single secret-detection rule: regex + metadata */
export interface SecretPattern {
  /** Unique rule identifier */
  id: string;
  /** Human-readable name shown in findings */
  name: string;
  /** Pattern to search for — do NOT include the `g` flag (scanner applies per line) */
  regex: RegExp;
  /** high = specific key format, very few false positives; medium = context-required */
  confidence: 'high' | 'medium';
}

export const SECRET_PATTERNS: SecretPattern[] = [
  // ── AI / LLM ─────────────────────────────────────────────────────────────

  {
    id: 'openai-key',
    name: 'OpenAI API Key',
    regex: /sk-[a-zA-Z0-9]{48,}/,
    confidence: 'high',
  },
  {
    id: 'openai-key-proj',
    name: 'OpenAI Project API Key',
    regex: /sk-proj-[a-zA-Z0-9_\-]{48,}/,
    confidence: 'high',
  },
  {
    id: 'anthropic-key',
    name: 'Anthropic API Key',
    regex: /sk-ant-[a-zA-Z0-9\-_]{90,}/,
    confidence: 'high',
  },
  {
    id: 'huggingface-token',
    name: 'Hugging Face Token',
    regex: /hf_[a-zA-Z0-9]{34,}/,
    confidence: 'high',
  },
  {
    id: 'cohere-key',
    name: 'Cohere API Key',
    regex: /(?:cohere[_\-]?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-zA-Z0-9]{40,}["']/i,
    confidence: 'medium',
  },

  // ── Stripe ────────────────────────────────────────────────────────────────

  {
    id: 'stripe-secret-key',
    name: 'Stripe Secret Key',
    regex: /sk_(?:live|test)_[a-zA-Z0-9]{24,}/,
    confidence: 'high',
  },
  {
    id: 'stripe-publishable-live',
    name: 'Stripe Live Publishable Key (server-side leak)',
    regex: /pk_live_[a-zA-Z0-9]{24,}/,
    confidence: 'high',
  },
  {
    id: 'stripe-restricted-key',
    name: 'Stripe Restricted Key',
    regex: /rk_(?:live|test)_[a-zA-Z0-9]{24,}/,
    confidence: 'high',
  },
  {
    id: 'stripe-webhook-secret',
    name: 'Stripe Webhook Signing Secret',
    regex: /whsec_[a-zA-Z0-9]{32,}/,
    confidence: 'high',
  },

  // ── AWS ───────────────────────────────────────────────────────────────────

  {
    id: 'aws-access-key-id',
    name: 'AWS Access Key ID',
    regex: /AKIA[0-9A-Z]{16}/,
    confidence: 'high',
  },
  {
    id: 'aws-secret-access-key',
    name: 'AWS Secret Access Key',
    regex: /(?:aws[_\-]?secret[_\-]?(?:access[_\-]?)?key)\s*[:=]\s*["'][A-Za-z0-9+\/]{40}["']/i,
    confidence: 'high',
  },
  {
    id: 'aws-session-token',
    name: 'AWS Session Token',
    regex: /(?:aws[_\-]?session[_\-]?token)\s*[:=]\s*["'][A-Za-z0-9+\/=]{100,}["']/i,
    confidence: 'medium',
  },

  // ── GCP / Firebase ────────────────────────────────────────────────────────

  {
    id: 'gcp-api-key',
    name: 'Google Cloud / Firebase API Key',
    regex: /AIza[0-9A-Za-z\-_]{35}/,
    confidence: 'high',
  },
  {
    id: 'gcp-oauth-client-secret',
    name: 'Google OAuth Client Secret',
    regex: /GOCSPX-[a-zA-Z0-9\-_]{28}/,
    confidence: 'high',
  },

  // ── Azure ─────────────────────────────────────────────────────────────────

  {
    id: 'azure-storage-connection',
    name: 'Azure Storage Connection String',
    regex: /DefaultEndpointsProtocol=https?;AccountName=[^;]+;AccountKey=[A-Za-z0-9+\/=]{86,}/,
    confidence: 'high',
  },
  {
    id: 'azure-subscription-key',
    name: 'Azure Cognitive Services Subscription Key',
    regex: /(?:ocp[_\-]?apim[_\-]?subscription[_\-]?key)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'high',
  },

  // ── GitHub ────────────────────────────────────────────────────────────────

  {
    id: 'gh-pat',
    name: 'GitHub Personal Access Token',
    regex: /ghp_[A-Za-z0-9]{36}/,
    confidence: 'high',
  },
  {
    id: 'gh-oauth-token',
    name: 'GitHub OAuth Token',
    regex: /gho_[A-Za-z0-9]{36}/,
    confidence: 'high',
  },
  {
    id: 'gh-server-token',
    name: 'GitHub Server-to-Server Token',
    regex: /ghs_[A-Za-z0-9]{36}/,
    confidence: 'high',
  },
  {
    id: 'gh-actions-token',
    name: 'GitHub Actions Token',
    regex: /gha_[A-Za-z0-9]{76}/,
    confidence: 'high',
  },
  {
    id: 'gh-user-token',
    name: 'GitHub User-to-Server Token',
    regex: /ghu_[A-Za-z0-9]{36}/,
    confidence: 'high',
  },
  {
    id: 'gh-refresh-token',
    name: 'GitHub Refresh Token',
    regex: /ghr_[A-Za-z0-9]{76}/,
    confidence: 'high',
  },

  // ── GitLab ────────────────────────────────────────────────────────────────

  {
    id: 'gitlab-pat',
    name: 'GitLab Personal Access Token',
    regex: /glpat-[a-zA-Z0-9\-_]{20}/,
    confidence: 'high',
  },
  {
    id: 'gitlab-runner-token',
    name: 'GitLab Runner Registration Token',
    regex: /glrt-[a-zA-Z0-9\-_]{20}/,
    confidence: 'high',
  },
  {
    id: 'gitlab-deploy-token',
    name: 'GitLab Deploy Token',
    regex: /gldt-[a-zA-Z0-9\-_]{20}/,
    confidence: 'high',
  },

  // ── npm / Package Registries ───────────────────────────────────────────────

  {
    id: 'npm-token',
    name: 'npm Access Token',
    regex: /npm_[a-zA-Z0-9]{36}/,
    confidence: 'high',
  },
  {
    id: 'pypi-token',
    name: 'PyPI API Token',
    regex: /pypi-[a-zA-Z0-9_\-]{50,}/,
    confidence: 'high',
  },

  // ── CI/CD ─────────────────────────────────────────────────────────────────

  {
    id: 'circleci-token',
    name: 'CircleCI API Token',
    regex: /(?:circle[_\-]?(?:ci[_\-]?)?(?:api[_\-]?)?token)\s*[:=]\s*["'][a-f0-9]{40}["']/i,
    confidence: 'high',
  },
  {
    id: 'travis-token',
    name: 'Travis CI Token',
    regex: /(?:travis[_\-]?(?:ci[_\-]?)?(?:api[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9]{22}["']/i,
    confidence: 'medium',
  },

  // ── Slack ─────────────────────────────────────────────────────────────────

  {
    id: 'slack-bot-token',
    name: 'Slack Bot Token',
    regex: /xoxb-[0-9]{11,13}-[0-9]{11,13}-[a-zA-Z0-9]{24}/,
    confidence: 'high',
  },
  {
    id: 'slack-user-token',
    name: 'Slack User Token',
    regex: /xoxp-[0-9]{11,13}-[0-9]{11,13}-[0-9]{11,13}-[a-f0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'slack-app-token',
    name: 'Slack App-Level Token',
    regex: /xapp-[0-9]-[A-Z0-9]{10,13}-[0-9]{13}-[a-f0-9]{64}/,
    confidence: 'high',
  },
  {
    id: 'slack-webhook',
    name: 'Slack Incoming Webhook URL',
    regex: /https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]+\/B[A-Z0-9]+\/[a-zA-Z0-9]+/,
    confidence: 'high',
  },

  // ── Discord ───────────────────────────────────────────────────────────────

  {
    id: 'discord-bot-token',
    name: 'Discord Bot Token',
    regex: /[MNO][A-Za-z0-9]{23}\.[A-Za-z0-9\-_]{6}\.[A-Za-z0-9\-_]{27}/,
    confidence: 'high',
  },
  {
    id: 'discord-webhook',
    name: 'Discord Webhook URL',
    regex: /https:\/\/discord(?:app)?\.com\/api\/webhooks\/[0-9]{17,19}\/[A-Za-z0-9\-_]{68}/,
    confidence: 'high',
  },

  // ── Telegram ──────────────────────────────────────────────────────────────

  {
    id: 'telegram-bot-token',
    name: 'Telegram Bot Token',
    regex: /[0-9]{8,10}:[A-Za-z0-9\-_]{35}/,
    confidence: 'high',
  },

  // ── Email providers ───────────────────────────────────────────────────────

  {
    id: 'sendgrid-key',
    name: 'SendGrid API Key',
    regex: /SG\.[a-zA-Z0-9\-_]{22}\.[a-zA-Z0-9\-_]{43}/,
    confidence: 'high',
  },
  {
    id: 'mailgun-key',
    name: 'Mailgun API Key',
    regex: /key-[a-f0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'mailchimp-key',
    name: 'Mailchimp API Key',
    regex: /[a-f0-9]{32}-us[0-9]{1,2}/,
    confidence: 'high',
  },
  {
    id: 'postmark-server-token',
    name: 'Postmark Server Token',
    regex: /(?:postmark[_\-]?(?:server[_\-]?)?token)\s*[:=]\s*["'][a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}["']/i,
    confidence: 'high',
  },
  {
    id: 'sparkpost-key',
    name: 'SparkPost API Key',
    regex: /(?:sparkpost[_\-]?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-f0-9]{40}["']/i,
    confidence: 'high',
  },
  {
    id: 'resend-api-key',
    name: 'Resend API Key',
    regex: /re_[a-zA-Z0-9]{30,}/,
    confidence: 'high',
  },

  // ── SMS ───────────────────────────────────────────────────────────────────

  {
    id: 'twilio-account-sid',
    name: 'Twilio Account SID',
    regex: /AC[a-f0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'twilio-api-key',
    name: 'Twilio API Key SID',
    regex: /SK[a-f0-9]{32}/,
    confidence: 'medium',
  },

  // ── Analytics / Monitoring ─────────────────────────────────────────────────

  {
    id: 'sentry-dsn',
    name: 'Sentry DSN with Embedded Secret',
    regex: /https:\/\/[a-f0-9]{32}:[a-f0-9]{32}@(?:o[0-9]+\.)?sentry\.io\/[0-9]+/,
    confidence: 'high',
  },
  {
    id: 'datadog-api-key',
    name: 'Datadog API Key',
    regex: /(?:dd[_\-]?api[_\-]?key|datadog[_\-]?api[_\-]?key)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'high',
  },
  {
    id: 'newrelic-api-key',
    name: 'New Relic License / API Key',
    regex: /NRAK-[A-Z0-9]{27}/,
    confidence: 'high',
  },
  {
    id: 'grafana-service-token',
    name: 'Grafana Service Account Token',
    regex: /glsa_[a-zA-Z0-9]{32}_[a-f0-9]{8}/,
    confidence: 'high',
  },
  {
    id: 'segment-write-key',
    name: 'Segment Write Key',
    regex: /(?:segment[_\-]?(?:write[_\-]?)?key)\s*[:=]\s*["'][A-Za-z0-9]{24,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'amplitude-api-key',
    name: 'Amplitude API Key',
    regex: /(?:amplitude[_\-]?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'medium',
  },

  // ── Infrastructure / Hosting ──────────────────────────────────────────────

  {
    id: 'digitalocean-token',
    name: 'DigitalOcean Personal Access Token',
    regex: /dop_v1_[a-f0-9]{64}/,
    confidence: 'high',
  },
  {
    id: 'linode-token',
    name: 'Linode Personal Access Token',
    regex: /(?:linode[_\-]?token)\s*[:=]\s*["'][a-f0-9]{64}["']/i,
    confidence: 'high',
  },
  {
    id: 'heroku-api-key',
    name: 'Heroku API Key',
    regex: /(?:heroku[_\-]?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}["']/i,
    confidence: 'high',
  },
  {
    id: 'cloudflare-api-key',
    name: 'Cloudflare Global API Key',
    regex: /(?:cloudflare[_\-]?(?:global[_\-]?)?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-z0-9]{37}["']/i,
    confidence: 'high',
  },
  {
    id: 'cloudflare-api-token',
    name: 'Cloudflare API Token',
    regex: /(?:cloudflare[_\-]?(?:api[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9_\-]{40}["']/i,
    confidence: 'medium',
  },
  {
    id: 'vercel-token',
    name: 'Vercel API Token',
    regex: /(?:vercel[_\-]?token)\s*[:=]\s*["'][a-zA-Z0-9]{24}["']/i,
    confidence: 'medium',
  },
  {
    id: 'netlify-token',
    name: 'Netlify Personal Access Token',
    regex: /(?:netlify[_\-]?(?:personal[_\-]?)?(?:access[_\-]?)?token)\s*[:=]\s*["'][a-f0-9]{40}["']/i,
    confidence: 'medium',
  },
  {
    id: 'railway-token',
    name: 'Railway API Token',
    regex: /(?:railway[_\-]?token)\s*[:=]\s*["'][a-f0-9\-]{36}["']/i,
    confidence: 'medium',
  },

  // ── Database Connection URIs ───────────────────────────────────────────────

  {
    id: 'mongodb-uri',
    name: 'MongoDB Connection URI with Credentials',
    regex: /mongodb(?:\+srv)?:\/\/[^@\s"']{3,}:[^@\s"']{3,}@[^\s"']+/,
    confidence: 'high',
  },
  {
    id: 'postgres-uri',
    name: 'PostgreSQL Connection URI with Credentials',
    regex: /postgres(?:ql)?:\/\/[^@\s"']{3,}:[^@\s"']{3,}@[^\s"']+/,
    confidence: 'high',
  },
  {
    id: 'mysql-uri',
    name: 'MySQL Connection URI with Credentials',
    regex: /mysql(?:2)?:\/\/[^@\s"']{3,}:[^@\s"']{3,}@[^\s"']+/,
    confidence: 'high',
  },
  {
    id: 'redis-uri',
    name: 'Redis Connection URI with Password',
    regex: /redis(?:s)?:\/\/[^@\s"':]+:[^@\s"']{3,}@[^\s"']+/,
    confidence: 'high',
  },
  {
    id: 'rabbitmq-uri',
    name: 'RabbitMQ Connection URI with Credentials',
    regex: /amqp(?:s)?:\/\/[^@\s"']{3,}:[^@\s"']{3,}@[^\s"']+/,
    confidence: 'high',
  },

  // ── Auth Providers ─────────────────────────────────────────────────────────

  {
    id: 'okta-api-token',
    name: 'Okta API Token (SSWS)',
    regex: /SSWS[a-zA-Z0-9_\-]{40,}/,
    confidence: 'high',
  },
  {
    id: 'auth0-client-secret',
    name: 'Auth0 Client Secret',
    regex: /(?:auth0[_\-]?client[_\-]?secret)\s*[:=]\s*["'][a-zA-Z0-9_\-]{60,}["']/i,
    confidence: 'high',
  },
  {
    id: 'supabase-service-role',
    name: 'Supabase / JWT Service Role Key',
    regex: /eyJ[a-zA-Z0-9_\-]+\.eyJ[a-zA-Z0-9_\-]+\.[a-zA-Z0-9_\-]+/,
    confidence: 'medium',
  },
  {
    id: 'clerk-secret-key',
    name: 'Clerk Secret Key',
    regex: /sk_(?:live|test)_[a-zA-Z0-9]{40,}/,
    confidence: 'high',
  },

  // ── Payments (non-Stripe) ──────────────────────────────────────────────────

  {
    id: 'paypal-client-secret',
    name: 'PayPal Client Secret',
    regex: /(?:paypal[_\-]?client[_\-]?secret)\s*[:=]\s*["'][a-zA-Z0-9_\-]{40,}["']/i,
    confidence: 'high',
  },
  {
    id: 'square-access-token',
    name: 'Square Access Token',
    regex: /EAA[a-zA-Z0-9]{60,}/,
    confidence: 'high',
  },

  // ── Private Keys / Certificates ────────────────────────────────────────────

  {
    id: 'private-key-rsa',
    name: 'RSA Private Key',
    regex: /-----BEGIN RSA PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'private-key-ec',
    name: 'EC Private Key',
    regex: /-----BEGIN EC PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'private-key-openssh',
    name: 'OpenSSH Private Key',
    regex: /-----BEGIN OPENSSH PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'private-key-pkcs8',
    name: 'PKCS8 Private Key',
    regex: /-----BEGIN PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'private-key-dsa',
    name: 'DSA Private Key',
    regex: /-----BEGIN DSA PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'pgp-private-key',
    name: 'PGP Private Key Block',
    regex: /-----BEGIN PGP PRIVATE KEY BLOCK-----/,
    confidence: 'high',
  },

  // ── Search / Realtime ──────────────────────────────────────────────────────

  {
    id: 'algolia-admin-key',
    name: 'Algolia Admin API Key',
    regex: /(?:algolia[_\-]?(?:admin[_\-]?)?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'high',
  },
  {
    id: 'pusher-app-secret',
    name: 'Pusher App Secret',
    regex: /(?:pusher[_\-]?(?:app[_\-]?)?secret)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'high',
  },
  {
    id: 'ably-api-key',
    name: 'Ably API Key',
    regex: /[a-zA-Z0-9]{8}\.[a-zA-Z0-9]{6}:[a-zA-Z0-9_\-]{32,}/,
    confidence: 'medium',
  },

  // ── Storage / CDN ─────────────────────────────────────────────────────────

  {
    id: 'cloudinary-url',
    name: 'Cloudinary URL with API Secret',
    regex: /cloudinary:\/\/[0-9]+:[a-zA-Z0-9_\-]+@[a-zA-Z0-9]+/,
    confidence: 'high',
  },

  // ── SaaS / Productivity ────────────────────────────────────────────────────

  {
    id: 'shopify-access-token',
    name: 'Shopify Access Token',
    regex: /shpat_[a-fA-F0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'shopify-shared-secret',
    name: 'Shopify Shared Secret',
    regex: /shpss_[a-fA-F0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'shopify-storefront-token',
    name: 'Shopify Storefront Access Token',
    regex: /shpca_[a-fA-F0-9]{32}/,
    confidence: 'high',
  },
  {
    id: 'hubspot-api-key',
    name: 'HubSpot API Key / Private App Token',
    regex: /(?:hubspot[_\-]?(?:api[_\-]?)?key)\s*[:=]\s*["'][a-f0-9\-]{36}["']/i,
    confidence: 'high',
  },
  {
    id: 'zendesk-api-token',
    name: 'Zendesk API Token',
    regex: /(?:zendesk[_\-]?(?:api[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9]{40}["']/i,
    confidence: 'high',
  },
  {
    id: 'airtable-api-key',
    name: 'Airtable Personal Access Token',
    regex: /pat[A-Za-z0-9]{14}\.[a-f0-9]{64}/,
    confidence: 'high',
  },
  {
    id: 'notion-api-key',
    name: 'Notion Internal Integration Token',
    regex: /secret_[a-zA-Z0-9]{43}/,
    confidence: 'high',
  },
  {
    id: 'linear-api-key',
    name: 'Linear API Key',
    regex: /lin_api_[a-zA-Z0-9]{40}/,
    confidence: 'high',
  },

  // ── Database PaaS ─────────────────────────────────────────────────────────

  {
    id: 'planetscale-token',
    name: 'PlanetScale API Token',
    regex: /pscale_tkn_[a-zA-Z0-9_]{32,}/,
    confidence: 'high',
  },
  {
    id: 'planetscale-password',
    name: 'PlanetScale Database Password',
    regex: /pscale_pw_[a-zA-Z0-9_]{32,}/,
    confidence: 'high',
  },
  {
    id: 'upstash-redis-token',
    name: 'Upstash Redis REST Token',
    regex: /(?:upstash[_\-]?(?:redis[_\-]?)?(?:rest[_\-]?)?(?:token|url))\s*[:=]\s*["'][a-zA-Z0-9_\-]{60,}["']/i,
    confidence: 'high',
  },
  {
    id: 'turso-auth-token',
    name: 'Turso Database Auth Token',
    regex: /(?:turso[_\-]?(?:auth[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9_\-\.]{80,}["']/i,
    confidence: 'high',
  },

  // ── Generic assignment patterns (medium confidence) ────────────────────────

  {
    id: 'generic-password',
    name: 'Hardcoded Password Assignment',
    regex: /(?:password|passwd|pwd)\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-secret',
    name: 'Hardcoded Secret Assignment',
    regex: /(?<![a-zA-Z])secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-api-key',
    name: 'Hardcoded API Key Assignment',
    regex: /(?:api[_\-]?key|apikey)\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-access-token',
    name: 'Hardcoded Access Token Assignment',
    regex: /(?:access[_\-]?token|auth[_\-]?token)\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-private-key-var',
    name: 'Hardcoded Private Key Variable',
    regex: /private[_\-]?key\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-signing-secret',
    name: 'Hardcoded Signing Secret',
    regex: /signing[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-webhook-secret',
    name: 'Hardcoded Webhook Secret',
    regex: /webhook[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-encryption-key',
    name: 'Hardcoded Encryption Key',
    regex: /encryption[_\-]?key\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-client-secret',
    name: 'Hardcoded Client Secret',
    regex: /client[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-database-password',
    name: 'Hardcoded Database Password',
    regex: /(?:db[_\-]?(?:password|pass|pwd)|database[_\-]?password)\s*[:=]\s*["'][^"']{4,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'generic-connection-string',
    name: 'Hardcoded Connection String',
    regex: /(?:connection[_\-]?string|db[_\-]?url|database[_\-]?url)\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'jwt-secret',
    name: 'Hardcoded JWT Secret',
    regex: /(?:jwt[_\-]?secret|nextauth[_\-]?secret|next[_\-]?auth[_\-]?secret)\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'session-secret',
    name: 'Hardcoded Session Secret',
    regex: /session[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'cookie-secret',
    name: 'Hardcoded Cookie Secret',
    regex: /cookie[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'csrf-secret',
    name: 'Hardcoded CSRF Secret',
    regex: /csrf[_\-]?secret\s*[:=]\s*["'][^"']{8,}["']/i,
    confidence: 'medium',
  },

  // ── Developer tools / Other SaaS ──────────────────────────────────────────

  {
    id: 'bitbucket-token',
    name: 'Bitbucket App Password / Token',
    regex: /(?:bitbucket[_\-]?(?:app[_\-]?)?(?:password|token))\s*[:=]\s*["'][a-zA-Z0-9]{20,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'jira-api-token',
    name: 'Jira / Atlassian API Token',
    regex: /(?:jira[_\-]?(?:api[_\-]?)?token|atlassian[_\-]?(?:api[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9]{24,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'intercom-token',
    name: 'Intercom Access Token',
    regex: /(?:intercom[_\-]?(?:access[_\-]?)?token)\s*[:=]\s*["'][a-zA-Z0-9_]{20,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'doppler-service-token',
    name: 'Doppler Service Token',
    regex: /dp\.st\.[a-zA-Z0-9_\-]{40,}/,
    confidence: 'high',
  },
  {
    id: 'vault-token',
    name: 'HashiCorp Vault Token',
    regex: /(?:vault[_\-]?token|hvs\.[a-zA-Z0-9]{24,})/i,
    confidence: 'medium',
  },
  {
    id: 'mapbox-token',
    name: 'Mapbox Secret Access Token',
    regex: /sk\.eyJ1IjoiW[a-zA-Z0-9_\-]{50,}/,
    confidence: 'high',
  },
  {
    id: 'braintree-private-key',
    name: 'Braintree Private Key',
    regex: /(?:braintree[_\-]?private[_\-]?key)\s*[:=]\s*["'][a-f0-9]{32}["']/i,
    confidence: 'high',
  },
  {
    id: 'lemon-squeezy-api-key',
    name: 'Lemon Squeezy API Key',
    regex: /(?:lemonsqueezy|lemon[_\-]?squeezy)[_\-]?(?:api[_\-]?)?key\s*[:=]\s*["'][a-zA-Z0-9_\-]{40,}["']/i,
    confidence: 'medium',
  },
  {
    id: 'aws-cloudfront-keypair',
    name: 'AWS CloudFront Key Pair ID',
    regex: /APKA[0-9A-Z]{16}/,
    confidence: 'high',
  },
  {
    id: 'firebase-service-account',
    name: 'Firebase Service Account Private Key',
    regex: /"private_key"\s*:\s*"-----BEGIN PRIVATE KEY-----/,
    confidence: 'high',
  },
  {
    id: 'github-app-installation-token',
    name: 'GitHub App Installation Access Token',
    regex: /ghs_[A-Za-z0-9]{36}|v1\.[a-f0-9]{40}/,
    confidence: 'medium',
  },
  {
    id: 'nextauth-secret-env',
    name: 'NEXTAUTH_SECRET Hardcoded Value',
    regex: /NEXTAUTH_SECRET\s*=\s*["']?[^\s"']{16,}["']?/,
    confidence: 'medium',
  },
  {
    id: 'generic-bearer-token',
    name: 'Hardcoded Bearer Token',
    regex: /[Bb]earer\s+[a-zA-Z0-9_\-\.]{20,}/,
    confidence: 'medium',
  },
  {
    id: 'neon-db-uri',
    name: 'Neon Database Connection URI',
    regex: /postgres(?:ql)?:\/\/[^@\s"']+:[^@\s"']+@[a-z0-9\-]+\.neon\.tech[^\s"']*/,
    confidence: 'high',
  },
];
