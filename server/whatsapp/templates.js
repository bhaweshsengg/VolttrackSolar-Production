/**
 * VoltTrack Solar - WhatsApp Business Cloud API Message Templates
 * Formats enquiry notifications for delivery to +64 22 426 6006
 */

/**
 * Renders a formatted plain-text WhatsApp notification message.
 * Compatible with Meta WhatsApp Cloud API text messages.
 * Includes complete customer name, phone, email, property location, and enquiry details.
 *
 * @param {Object} enquiry
 * @returns {string} Formatted WhatsApp message with bold/emoji formatting
 */
export function renderWhatsAppTextMessage(enquiry) {
  const formTypeLabel = (enquiry.formType || 'quote').toUpperCase();
  const location = enquiry.location || 'Not specified';
  const propertyType = enquiry.propertyType || 'Not specified';
  const message = enquiry.message && enquiry.message.trim() !== ''
    ? enquiry.message.trim()
    : 'No additional notes provided.';

  return [
    `☀️ *NEW ${formTypeLabel} ENQUIRY RECEIVED* ☀️`,
    `*VoltTrack Solar Solutions*`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📋 *Ref ID:* ${enquiry.id || 'Pending'}`,
    `👤 *Customer Name:* ${enquiry.name || 'Unknown'}`,
    `📞 *Phone:* ${enquiry.phone || 'N/A'}`,
    `✉️ *Email:* ${enquiry.email || 'N/A'}`,
    `📍 *Property Location:* ${location}`,
    `🏠 *Property Type:* ${propertyType}`,
    `🏷️ *Enquiry Type:* ${enquiry.formType || 'quote'}`,
    `🕒 *Submitted (NZ):* ${enquiry.submittedAtNZ || new Date().toISOString()}`,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `📝 *Enquiry Details:*`,
    message,
    `━━━━━━━━━━━━━━━━━━━━━━━━━`,
    `⚡ *Action Required:* Please contact customer at your earliest convenience.`
  ].join('\n');
}

/**
 * Builds an official Meta WhatsApp Cloud API template payload.
 * Used when WHATSAPP_TEMPLATE_NAME is set with an approved Meta template.
 *
 * Parameters passed to Body:
 * 1: Reference ID
 * 2: Customer Name
 * 3: Phone
 * 4: Email
 * 5: Property Location
 * 6: Property Type
 * 7: Message Summary
 *
 * @param {Object} enquiry
 * @param {string} templateName
 * @param {string} templateLang
 * @returns {Object} WhatsApp Cloud API template object
 */
export function renderWhatsAppTemplatePayload(enquiry, templateName, templateLang = 'en_US') {
  const location = enquiry.location || 'Not specified';
  const propertyType = enquiry.propertyType || 'Not specified';
  const safeMessage = (enquiry.message || 'Solar enquiry').slice(0, 500);

  return {
    name: templateName,
    language: {
      code: templateLang || 'en_US'
    },
    components: [
      {
        type: 'body',
        parameters: [
          { type: 'text', text: String(enquiry.id || 'N/A') },
          { type: 'text', text: String(enquiry.name || 'Customer') },
          { type: 'text', text: String(enquiry.phone || 'N/A') },
          { type: 'text', text: String(enquiry.email || 'N/A') },
          { type: 'text', text: String(location) },
          { type: 'text', text: String(propertyType) },
          { type: 'text', text: String(safeMessage) }
        ]
      }
    ]
  };
}
