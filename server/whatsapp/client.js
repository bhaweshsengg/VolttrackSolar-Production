import { config, normalizeWhatsAppNumber } from '../config.js';

/**
 * Sends a message via the Meta WhatsApp Business Cloud API.
 * Docs: https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages
 *
 * @param {Object} params
 * @param {string} params.to - Recipient phone number (e.g. "64224266006")
 * @param {'text'|'template'} [params.type='text'] - Message type
 * @param {string} [params.text] - Formatted text message body
 * @param {Object} [params.template] - Meta approved template payload
 * @param {Object} [params.customConfig] - Optional config overrides for testing
 * @returns {Promise<{ success: boolean, messageId?: string, error?: string, status?: number, raw?: any }>}
 */
export async function sendWhatsAppMessage({
  to,
  type = 'text',
  text,
  template,
  customConfig = null
}) {
  const cfg = customConfig || config.whatsapp;

  const phoneNumberId = cfg.phoneNumberId;
  const accessToken = cfg.accessToken;
  const apiVersion = cfg.apiVersion || 'v21.0';
  const recipientPhone = normalizeWhatsAppNumber(to || cfg.recipientPhone);

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: 'WhatsApp Business Cloud API credentials missing (WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN).'
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  let payload;
  if (type === 'template' && template) {
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipientPhone,
      type: 'template',
      template: template
    };
  } else {
    payload = {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipientPhone,
      type: 'text',
      text: {
        preview_url: false,
        body: text || ''
      }
    };
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const metaError = data.error || {};
      const errorMessage = metaError.message || `Meta WhatsApp API HTTP ${res.status}: ${res.statusText}`;
      const errorCode = metaError.code ? ` (Code: ${metaError.code})` : '';
      const fbTrace = metaError.fbtrace_id ? ` [fbtrace_id: ${metaError.fbtrace_id}]` : '';

      return {
        success: false,
        status: res.status,
        error: `${errorMessage}${errorCode}${fbTrace}`,
        metaError,
        raw: data
      };
    }

    const messageId = data.messages && data.messages[0] ? data.messages[0].id : null;

    return {
      success: true,
      status: res.status,
      messageId,
      raw: data
    };
  } catch (err) {
    clearTimeout(timeoutId);

    const isAbort = err.name === 'AbortError';
    const msg = isAbort ? 'WhatsApp Cloud API request timed out after 12 seconds' : err.message;

    return {
      success: false,
      error: msg
    };
  }
}

/**
 * Diagnostic helper: Verifies WhatsApp credentials by querying phone number details.
 * GET https://graph.facebook.com/{apiVersion}/{phoneNumberId}
 */
export async function verifyWhatsAppCredentials(customConfig = null) {
  const cfg = customConfig || config.whatsapp;
  const phoneNumberId = cfg.phoneNumberId;
  const accessToken = cfg.accessToken;
  const apiVersion = cfg.apiVersion || 'v21.0';

  if (!phoneNumberId || !accessToken) {
    return {
      configured: false,
      connected: false,
      error: 'WhatsApp credentials not provided (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN).'
    };
  }

  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}?fields=verified_name,display_phone_number,quality_rating`;

  try {
    const res = await fetch(endpoint, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${accessToken}`
      }
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      return {
        configured: true,
        connected: false,
        status: res.status,
        error: data.error?.message || `HTTP ${res.status}: ${res.statusText}`
      };
    }

    return {
      configured: true,
      connected: true,
      displayPhoneNumber: data.display_phone_number,
      verifiedName: data.verified_name,
      qualityRating: data.quality_rating
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      error: err.message
    };
  }
}
