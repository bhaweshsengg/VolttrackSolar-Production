import { config, normalizeWhatsAppNumber } from '../config.js';
import { renderWhatsAppTextMessage, renderWhatsAppTemplatePayload } from './templates.js';
import { sendWhatsAppMessage } from './client.js';
import { updateEnquiryStatus } from '../storage/enquiryStore.js';

// In-memory duplicate prevention cache (15-minute window per enquiry ID)
const recentDispatches = new Map();
const CACHE_TTL_MS = 15 * 60 * 1000;

function purgeOldCache() {
  const now = Date.now();
  for (const [id, entry] of recentDispatches.entries()) {
    if (now - entry.timestamp > CACHE_TTL_MS) {
      recentDispatches.delete(id);
    }
  }
}

/**
 * Dispatches an automatic WhatsApp notification to the business owner (+64 22 426 6006).
 *
 * @param {Object} enquiry - Full enquiry record with id, name, phone, email, etc.
 * @param {Object} [options] - Optional override settings (e.g. for testing)
 * @returns {Promise<{ sent: boolean, messageId: string|null, error: string|null, skipped?: boolean }>}
 */
export async function dispatchWhatsAppEnquiry(enquiry, options = {}) {
  purgeOldCache();

  const enquiryId = enquiry.id || 'unassigned';
  const recipient = normalizeWhatsAppNumber(
    options.to || config.whatsapp.recipientPhone || '64224266006'
  );

  // 1. Prevent duplicate sends for the same enquiry
  if (recentDispatches.has(enquiryId)) {
    const existing = recentDispatches.get(enquiryId);
    console.log(`[WHATSAPP DUPLICATE] Notification for ${enquiryId} already dispatched. Duplicate prevented.`);
    return {
      sent: true,
      duplicateSkipped: true,
      messageId: existing.messageId,
      error: null
    };
  }

  if (enquiry.status && enquiry.status.whatsappNotification === 'sent') {
    console.log(`[WHATSAPP DUPLICATE] Storage record shows ${enquiryId} was already sent. Skipping.`);
    return {
      sent: true,
      duplicateSkipped: true,
      messageId: enquiry.status.whatsappMessageId || null,
      error: null
    };
  }

  // 2. Check if WhatsApp is configured
  if (!config.isWhatsAppConfigured() && !options.clientMock) {
    const reason = 'WhatsApp Cloud API credentials not configured (WHATSAPP_PHONE_NUMBER_ID / WHATSAPP_ACCESS_TOKEN).';
    console.log(`[WHATSAPP] Notification for ${enquiryId} skipped: ${reason}`);

    if (enquiry.id) {
      await updateEnquiryStatus(enquiry.id, {
        whatsappNotification: 'not_configured',
        whatsappError: reason
      }).catch(() => {});
    }

    return {
      sent: false,
      skipped: true,
      messageId: null,
      error: reason
    };
  }

  // 3. Prepare message content
  const textMessage = renderWhatsAppTextMessage(enquiry);
  const templateName = options.templateName || config.whatsapp.templateName;
  const templateLang = options.templateLang || config.whatsapp.templateLang || 'en_US';
  const messageType = options.messageType || config.whatsapp.messageType || 'auto';

  let sendResult;

  if (options.clientMock) {
    // Allows injection of mock client in test suite
    sendResult = await options.clientMock(enquiry);
  } else if (messageType === 'template' || (messageType === 'auto' && templateName)) {
    // Attempt template send first
    const templatePayload = renderWhatsAppTemplatePayload(enquiry, templateName, templateLang);
    sendResult = await sendWhatsAppMessage({
      to: recipient,
      type: 'template',
      template: templatePayload
    });

    // If template failed because it does not exist / isn't approved, fallback to text in auto mode
    if (!sendResult.success && messageType === 'auto') {
      console.warn(`[WHATSAPP TEMPLATE FALLBACK] Template "${templateName}" failed (${sendResult.error}). Retrying with formatted text message.`);
      sendResult = await sendWhatsAppMessage({
        to: recipient,
        type: 'text',
        text: textMessage
      });
    }
  } else {
    // Direct rich text message
    sendResult = await sendWhatsAppMessage({
      to: recipient,
      type: 'text',
      text: textMessage
    });
  }

  // 4. Handle result and log independently
  if (sendResult.success) {
    const messageId = sendResult.messageId;
    recentDispatches.set(enquiryId, { messageId, timestamp: Date.now() });

    console.log(`[WHATSAPP SUCCESS] Notification sent for ${enquiryId} to +${recipient}. MessageId: ${messageId}`);

    if (enquiry.id) {
      await updateEnquiryStatus(enquiry.id, {
        whatsappNotification: 'sent',
        whatsappMessageId: messageId,
        whatsappError: null
      }).catch(() => {});
    }

    return {
      sent: true,
      messageId,
      error: null
    };
  } else {
    const errorMsg = sendResult.error || 'Unknown WhatsApp delivery failure';
    console.error(`[WHATSAPP ERROR] Failed to send WhatsApp notification for ${enquiryId}:`, errorMsg);

    if (enquiry.id) {
      await updateEnquiryStatus(enquiry.id, {
        whatsappNotification: 'failed',
        whatsappError: errorMsg
      }).catch(() => {});
    }

    return {
      sent: false,
      messageId: null,
      error: errorMsg
    };
  }
}
