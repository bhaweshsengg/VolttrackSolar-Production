import express from 'express';
import cors from 'cors';

import { config } from './config.js';
import {
  validateEnquiryInput,
  generateFingerprint,
  RateLimiter
} from './utils/security.js';
import { saveEnquiry, updateEnquiryStatus } from './storage/enquiryStore.js';
import { dispatchEnquiryEmails } from './email/dispatcher.js';
import { verifySmtp } from './email/transporter.js';
import { dispatchWhatsAppEnquiry } from './whatsapp/dispatcher.js';
import { verifyWhatsAppCredentials } from './whatsapp/client.js';

const app = express();

// Trust reverse proxy (needed for accurate IP rate limiting on hosts like Vercel, Railway, Cloudflare, Nginx)
app.set('trust proxy', 1);

// CORS configuration supporting local dev and production Vercel domains
const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5000',
  'https://www.volttracksolar.co.nz',
  'https://volttracksolar.co.nz',
  config.clientOrigin
].filter(Boolean));

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like same-origin fetches or mobile requests)
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    // Allow any subdomain of volttracksolar.co.nz
    if (/^https:\/\/([a-z0-9-]+\.)?volttracksolar\.co\.nz$/i.test(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  credentials: true
}));
app.use(express.json({ limit: '100kb' }));

// Rate limiter instance
const rateLimiter = new RateLimiter(
  config.rateLimit.windowMs,
  config.rateLimit.maxPerWindow,
  config.rateLimit.duplicateWindowMs
);

/**
 * Health Check Endpoint
 * Supports both /api/health and /health
 */
app.get(['/api/health', '/health'], (_req, res) => {
  const missing = [];
  if (!config.smtp.host) missing.push('SMTP_HOST');
  if (!config.smtp.user) missing.push('SMTP_USER');
  if (!config.smtp.password) missing.push('SMTP_PASSWORD');

  const missingWhatsApp = [];
  if (!config.whatsapp.phoneNumberId) missingWhatsApp.push('WHATSAPP_PHONE_NUMBER_ID');
  if (!config.whatsapp.accessToken) missingWhatsApp.push('WHATSAPP_ACCESS_TOKEN');

  res.json({
    ok: true,
    service: 'VoltTrackSolar Solutions API',
    smtpConfigured: config.isSmtpConfigured(),
    whatsappConfigured: config.isWhatsAppConfigured(),
    diagnostics: {
      hasHost: Boolean(config.smtp.host),
      hasUser: Boolean(config.smtp.user),
      hasPassword: Boolean(config.smtp.password),
      port: config.smtp.port,
      secure: config.smtp.secure,
      missingConfig: missing,
      whatsapp: {
        enabled: config.whatsapp.enabled,
        configured: config.isWhatsAppConfigured(),
        recipientPhone: config.whatsapp.recipientPhone,
        hasPhoneNumberId: Boolean(config.whatsapp.phoneNumberId),
        hasToken: Boolean(config.whatsapp.accessToken),
        apiVersion: config.whatsapp.apiVersion,
        templateName: config.whatsapp.templateName || null,
        missingConfig: missingWhatsApp,
      }
    },
    timestamp: new Date().toISOString()
  });
});

/**
 * Diagnostic WhatsApp Status Endpoint (Read-only status, no secrets exposed)
 * Supports both /api/whatsapp/status and /whatsapp/status
 */
app.get(['/api/whatsapp/status', '/whatsapp/status'], async (_req, res) => {
  const status = await verifyWhatsAppCredentials();
  res.json({
    ok: status.connected,
    whatsapp: {
      enabled: config.whatsapp.enabled,
      configured: config.isWhatsAppConfigured(),
      recipientPhone: config.whatsapp.recipientPhone,
      hasPhoneNumberId: Boolean(config.whatsapp.phoneNumberId),
      hasToken: Boolean(config.whatsapp.accessToken),
      apiVersion: config.whatsapp.apiVersion,
      templateName: config.whatsapp.templateName || null,
      ...status
    }
  });
});

/**
 * Diagnostic SMTP Status Endpoint (Read-only status, no passwords exposed)
 * Supports both /api/smtp/status and /smtp/status
 */
app.get(['/api/smtp/status', '/smtp/status'], async (_req, res) => {
  const status = await verifySmtp();
  res.json({
    ok: status.connected && status.authenticated,
    smtp: status
  });
});

/**
 * Main Enquiry Submission Endpoint
 * Supports both /api/enquiries and /enquiries
 */
app.post(['/api/enquiries', '/enquiries'], async (req, res) => {
  try {
    const rawBody = req.body || {};

    // 1. Honeypot check (anti-spam)
    if (rawBody.website || rawBody.b_hp_field) {
      console.warn('[SECURITY] Spam submission detected via honeypot field.');
      return res.status(400).json({
        ok: false,
        message: 'Invalid submission detected.'
      });
    }

    // 2. Validate user input
    const validation = validateEnquiryInput(rawBody);
    if (!validation.isValid) {
      return res.status(400).json({
        ok: false,
        message: 'Please correct the highlighted fields.',
        errors: validation.errors
      });
    }

    const { data } = validation;

    // 3. Rate limiting and duplicate prevention
    const clientIp = req.headers['x-forwarded-for'] || req.socket.remoteAddress || req.ip || 'unknown';
    const fingerprint = generateFingerprint(data);
    const rateCheck = rateLimiter.check(clientIp, fingerprint);

    if (!rateCheck.allowed) {
      if (rateCheck.reason === 'duplicate') {
        return res.status(429).json({
          ok: false,
          message: 'This enquiry has already been submitted. Please wait before submitting again.'
        });
      }
      return res.status(429).json({
        ok: false,
        message: 'Too many submissions from your connection. Please wait a few minutes before trying again.'
      });
    }

    // 4. Preserve enquiry data atomically BEFORE attempting email dispatch
    const record = await saveEnquiry({
      ...data,
      ip: clientIp,
      userAgent: req.get('user-agent') || 'unknown',
    });

    console.log(`[ENQUIRY RECEIVED] Saved enquiry ${record.id} (type: ${data.formType || 'quote'})`);

    const enquiryPayload = {
      ...data,
      id: record.id,
      submittedAtNZ: record.submittedAtNZ,
    };

    // 5. Dispatch email notification (if SMTP is configured)
    let emailResults = {
      business: { sent: false, error: 'SMTP not configured' },
      customer: { sent: false, error: 'SMTP not configured' }
    };

    if (config.isSmtpConfigured()) {
      emailResults = await dispatchEnquiryEmails(enquiryPayload);
    } else {
      console.warn(`[SMTP WARNING] SMTP_PASSWORD is not configured. Enquiry ${record.id} saved to database but email not dispatched.`);
      await updateEnquiryStatus(record.id, {
        businessEmail: 'failed',
        customerAck: 'failed',
        emailError: 'SMTP_PASSWORD is not configured on server.',
        lastError: 'SMTP_PASSWORD is not configured on server.'
      }).catch(() => {});
    }

    // 6. Dispatch WhatsApp notification to business (+64 22 426 6006)
    const whatsappResult = await dispatchWhatsAppEnquiry(enquiryPayload);

    // 7. Handle response based on notification outcomes
    const businessNotified = emailResults.business.sent || whatsappResult.sent;

    if (businessNotified) {
      return res.status(200).json({
        ok: true,
        referenceId: record.id,
        message: 'Thanks — your enquiry has been sent. Our team will be in touch soon.',
        customerAckSent: emailResults.customer.sent,
        whatsappSent: whatsappResult.sent,
        emailSent: emailResults.business.sent
      });
    }

    // If both channels are completely unconfigured, return 503
    if (!config.isSmtpConfigured() && !config.isWhatsAppConfigured()) {
      return res.status(503).json({
        ok: false,
        referenceId: record.id,
        message: `Your enquiry has been received and saved (Reference: ${record.id}). However, our automated dispatch is temporarily offline. Our team has your details and will contact you directly.`
      });
    }

    // If delivery failed, log failures independently and return 502 with saved reference ID
    const failureSummary = [
      emailResults.business.error ? `Email: ${emailResults.business.error}` : null,
      whatsappResult.error ? `WhatsApp: ${whatsappResult.error}` : null
    ].filter(Boolean).join(' | ');

    console.error(`[ENQUIRY FAILED] Failed to deliver business notification for ${record.id}: ${failureSummary}`);

    return res.status(502).json({
      ok: false,
      referenceId: record.id,
      message: `We could not send your enquiry notification at this moment. Your message has been safely saved (Reference: ${record.id}) and our team will review it shortly.`,
      diagnostics: {
        emailSent: emailResults.business.sent,
        whatsappSent: whatsappResult.sent
      }
    });

  } catch (err) {
    console.error('[UNCAUGHT SERVER ERROR in /api/enquiries]:', err);
    return res.status(500).json({
      ok: false,
      message: 'An unexpected error occurred while processing your enquiry. Please try again shortly.'
    });
  }
});

export default app;

