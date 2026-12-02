import { normalizeWhatsAppNumber, config } from '../config.js';
import { renderWhatsAppTextMessage, renderWhatsAppTemplatePayload } from '../whatsapp/templates.js';
import { dispatchWhatsAppEnquiry } from '../whatsapp/dispatcher.js';
import { sendWhatsAppMessage, verifyWhatsAppCredentials } from '../whatsapp/client.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ ${message}`);
    passed++;
  } else {
    console.error(`  ✗ FAIL: ${message}`);
    failed++;
  }
}

async function runWhatsAppTests() {
  console.log('====================================================');
  console.log(' VoltTrack Solar - WhatsApp Business API Test Suite');
  console.log('====================================================\n');

  // TEST 1: Phone Number Normalization
  console.log('[TEST 1] Phone Number Normalization to WhatsApp Format (64224266006)');
  assert(normalizeWhatsAppNumber('+64 22 426 6006') === '64224266006', '+64 22 426 6006 normalized to 64224266006');
  assert(normalizeWhatsAppNumber('022 426 6006') === '64224266006', '022 426 6006 normalized to 64224266006');
  assert(normalizeWhatsAppNumber('0224266006') === '64224266006', '0224266006 normalized to 64224266006');
  assert(normalizeWhatsAppNumber('+64224266006') === '64224266006', '+64224266006 normalized to 64224266006');
  assert(normalizeWhatsAppNumber('(022) 426-6006') === '64224266006', '(022) 426-6006 normalized to 64224266006');
  assert(normalizeWhatsAppNumber('64224266006') === '64224266006', '64224266006 preserved directly');
  assert(normalizeWhatsAppNumber('') === '64224266006', 'Empty input falls back to default 64224266006');

  // TEST 2: Plain Text WhatsApp Message Template Rendering
  console.log('\n[TEST 2] Plain Text WhatsApp Message Rendering');
  const sampleEnquiry = {
    id: 'VTS-20261130-WA9911',
    name: 'Liam Neeson',
    email: 'liam@example.co.nz',
    phone: '+64 21 888 9999',
    propertyType: 'Residential home',
    location: 'Lower Hutt, Wellington',
    message: 'Looking for a 6.5kW system with battery ready hybrid inverter.',
    formType: 'quote',
    submittedAtNZ: 'Monday, 30 November 2026 at 2:30:00 pm NZDT'
  };

  const textMsg = renderWhatsAppTextMessage(sampleEnquiry);
  assert(textMsg.includes('*NEW QUOTE ENQUIRY RECEIVED*'), 'Message includes uppercase form type header');
  assert(textMsg.includes('VTS-20261130-WA9911'), 'Message includes reference ID');
  assert(textMsg.includes('Liam Neeson'), 'Message includes customer name');
  assert(textMsg.includes('+64 21 888 9999'), 'Message includes customer phone');
  assert(textMsg.includes('liam@example.co.nz'), 'Message includes customer email');
  assert(textMsg.includes('Lower Hutt, Wellington'), 'Message includes property location');
  assert(textMsg.includes('Residential home'), 'Message includes property type');
  assert(textMsg.includes('Looking for a 6.5kW system with battery ready hybrid inverter.'), 'Message includes complete enquiry text');

  // TEST 3: Approved Meta Template Payload Rendering
  console.log('\n[TEST 3] Meta Approved Template Payload Construction');
  const templatePayload = renderWhatsAppTemplatePayload(sampleEnquiry, 'volttrack_enquiry_alert', 'en_US');
  assert(templatePayload.name === 'volttrack_enquiry_alert', 'Template name mapped properly');
  assert(templatePayload.language.code === 'en_US', 'Template language mapped to en_US');
  assert(Array.isArray(templatePayload.components), 'Components array generated');
  const bodyComponent = templatePayload.components.find(c => c.type === 'body');
  assert(!!bodyComponent, 'Body component exists in payload');
  assert(bodyComponent.parameters.length === 7, 'Body contains 7 structured parameters');
  assert(bodyComponent.parameters[0].text === 'VTS-20261130-WA9911', 'Param 1 has reference ID');
  assert(bodyComponent.parameters[1].text === 'Liam Neeson', 'Param 2 has customer name');
  assert(bodyComponent.parameters[2].text === '+64 21 888 9999', 'Param 3 has phone');
  assert(bodyComponent.parameters[3].text === 'liam@example.co.nz', 'Param 4 has email');
  assert(bodyComponent.parameters[4].text === 'Lower Hutt, Wellington', 'Param 5 has location');
  assert(bodyComponent.parameters[5].text === 'Residential home', 'Param 6 has property type');
  assert(bodyComponent.parameters[6].text.includes('Looking for a 6.5kW system'), 'Param 7 has enquiry details');

  // TEST 4: Dispatcher Duplicate Prevention
  console.log('\n[TEST 4] WhatsApp Duplicate Message Prevention');
  let mockCalls = 0;
  const mockClient = async (enquiry) => {
    mockCalls++;
    return { success: true, messageId: `wamid.HBgLMTEyMjMz-${mockCalls}` };
  };

  const dispatch1 = await dispatchWhatsAppEnquiry(sampleEnquiry, { clientMock: mockClient });
  assert(dispatch1.sent === true, 'First dispatch succeeded');
  assert(dispatch1.messageId === 'wamid.HBgLMTEyMjMz-1', 'First dispatch received message ID');
  assert(mockCalls === 1, 'Mock API called once');

  const dispatch2 = await dispatchWhatsAppEnquiry(sampleEnquiry, { clientMock: mockClient });
  assert(dispatch2.sent === true, 'Duplicate dispatch marked sent');
  assert(dispatch2.duplicateSkipped === true, 'Duplicate was recognized and skipped');
  assert(mockCalls === 1, 'Mock API was NOT called second time (duplicate prevented)');

  // TEST 5: Independent Failure Logging & Error Handling
  console.log('\n[TEST 5] Independent Failure Handling');
  const failingEnquiry = {
    id: 'VTS-20261130-FAIL01',
    name: 'Error Test',
    email: 'err@test.co.nz',
    phone: '021 000 0000',
    location: 'Auckland',
    message: 'Test failure resilience'
  };

  const failingMockClient = async () => {
    return {
      success: false,
      status: 400,
      error: 'Meta Graph API Error: (#131030) Recipient phone number not in allowed list [fbtrace_id: Em38X129]'
    };
  };

  const failResult = await dispatchWhatsAppEnquiry(failingEnquiry, { clientMock: failingMockClient });
  assert(failResult.sent === false, 'Failed send returns sent: false');
  assert(failResult.error.includes('#131030'), 'Error message contains Meta API error code');
  assert(failResult.error.includes('fbtrace_id'), 'Error message captures trace ID');

  // TEST 6: Missing Credentials Resilience (Safe Non-crashing Behavior)
  console.log('\n[TEST 6] Missing Credentials Safe Handling');
  const missingCredsResult = await sendWhatsAppMessage({
    to: '64224266006',
    text: 'Test message',
    customConfig: { phoneNumberId: '', accessToken: '' }
  });
  assert(missingCredsResult.success === false, 'Returns success: false when credentials missing');
  assert(missingCredsResult.error.includes('credentials missing'), 'Error clearly indicates missing credentials');

  console.log('\n====================================================');
  console.log(`WhatsApp Results: ${passed} Passed, ${failed} Failed`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runWhatsAppTests().catch(err => {
  console.error('Fatal WhatsApp test error:', err);
  process.exit(1);
});
