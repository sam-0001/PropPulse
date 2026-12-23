import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  sanitizePhoneForMeta,
  normalizeLeadPhone,
  phonesMatch,
  isValidE164,
  formatPhoneDisplay,
} from '../services/crm/phoneUtils.js';
import {
  isBusinessScopedUserId,
  resolveInboundIdentity,
  hasUsableIdentity,
  resolveContactSendTarget,
} from '../services/crm/waIdentity.js';
import {
  parseAppSecrets,
  verifyMetaWebhookSignature,
  verifyTokenMatches,
} from '../services/crm/webhookSignature.js';
import {
  resolveKeyring,
  encryptSecret,
  decryptSecret,
  maskSecret,
  DecryptionError,
} from '../services/crm/encryption.js';
import { parseReferral, safeReferralUrl } from '../services/crm/referralSource.js';
import { parseWhatsAppWebhook, shouldAdvanceMessageStatus } from '../services/crm/webhookParser.js';

test('phoneUtils normalizes Indian and international phone numbers', () => {
  assert.equal(sanitizePhoneForMeta('+91 73504-84629'), '917350484629');
  assert.equal(normalizeLeadPhone('7350484629'), '917350484629');
  assert.equal(formatPhoneDisplay('917350484629'), '+91 73504 84629');
  assert.equal(phonesMatch('9107350484629', '917350484629'), true);
  assert.equal(phonesMatch('919820000101', '919820000102'), false);
  assert.equal(isValidE164('917350484629'), true);
  assert.equal(isValidE164('012345'), false);
});

test('waIdentity handles both phone numbers and BSUID usernames', () => {
  assert.equal(isBusinessScopedUserId('IN.13491208655302741918'), true);
  assert.equal(isBusinessScopedUserId('IN.ENT.11815799212886844830'), true);
  assert.equal(isBusinessScopedUserId('917350484629'), false);

  const bsuidIdentity = resolveInboundIdentity(
    { from_user_id: 'IN.13491208655302741918' },
    { profile: { name: 'Rohan', username: '@rohan_pune' }, user_id: 'IN.13491208655302741918' },
  );
  assert.equal(hasUsableIdentity(bsuidIdentity), true);
  assert.equal(bsuidIdentity.phone, '');
  assert.equal(bsuidIdentity.waUsername, 'rohan_pune');

  assert.deepEqual(resolveContactSendTarget({ waUserId: 'IN.13491208655302741918' }), {
    target: 'IN.13491208655302741918',
    isPhone: false,
  });
  assert.deepEqual(resolveContactSendTarget({ phoneNormalized: '917350484629' }), {
    target: '917350484629',
    isPhone: true,
  });
});

test('webhookSignature verifies HMAC-SHA256 fail-closed and multi-app secrets', () => {
  const secretA = 'secret-alpha';
  const secretB = 'secret-beta';
  const rawBody = JSON.stringify({ object: 'whatsapp_business_account' });
  const sigB = 'sha256=' + crypto.createHmac('sha256', secretB).update(rawBody).digest('hex');

  assert.deepEqual(parseAppSecrets(` ${secretA}, , ${secretB} `), [secretA, secretB]);
  assert.equal(verifyMetaWebhookSignature(rawBody, sigB, ''), null);
  assert.equal(verifyMetaWebhookSignature(rawBody, 'sha256=bad', `${secretA},${secretB}`), null);

  const verified = verifyMetaWebhookSignature(rawBody, sigB, `${secretA},${secretB}`);
  assert.equal(verified?.secret, secretB);
  assert.equal(verified?.hasOtherApps, true);

  assert.equal(verifyTokenMatches('my-verify-token', 'my-verify-token'), true);
  assert.equal(verifyTokenMatches('my-verify-token', 'wrong-token'), false);
});

test('encryption supports AES-256-GCM round-trip, keyring rotation, and tamper detection', () => {
  const key1 = crypto.randomBytes(32).toString('hex');
  const key2 = crypto.randomBytes(32).toString('hex');
  const ring1 = resolveKeyring('', key1);
  const ring2 = resolveKeyring(`2:${key2}`, key1);

  const cipherV1 = encryptSecret('EAAG-super-secret-meta-token', ring1);
  assert.ok(cipherV1.startsWith('v1:'));
  assert.equal(decryptSecret(cipherV1, ring1), 'EAAG-super-secret-meta-token');
  assert.equal(decryptSecret(cipherV1, ring2), 'EAAG-super-secret-meta-token');

  const cipherV2 = encryptSecret('rotated-token', ring2);
  assert.ok(cipherV2.startsWith('v2:'));
  assert.equal(decryptSecret(cipherV2, ring2), 'rotated-token');
  assert.throws(() => decryptSecret(cipherV2, ring1), DecryptionError);

  const tampered = cipherV2.slice(0, -2) + (cipherV2.endsWith('aa') ? 'bb' : 'aa');
  assert.throws(() => decryptSecret(tampered, ring2), DecryptionError);
  assert.equal(maskSecret('EAAG1234567890WXYZ'), 'EAAG••••WXYZ');
});

test('referralSource sanitizes unsafe URLs and extracts Click-to-WhatsApp metadata', () => {
  assert.equal(safeReferralUrl('javascript:alert(1)'), null);
  assert.equal(safeReferralUrl('https://instagram.com/p/abc'), 'https://instagram.com/p/abc');
  const parsed = parseReferral({
    source_type: 'AD',
    headline: '  Solstice 4BHK Villa  ',
    source_url: 'https://fb.me/villa',
    image_url: 'ftp://bad.example.com/x.png',
    ctwa_clid: 'ctwa_123',
  });
  assert.deepEqual(parsed, {
    source_type: 'ad',
    headline: 'Solstice 4BHK Villa',
    source_url: 'https://fb.me/villa',
    ctwa_clid: 'ctwa_123',
  });
});

test('webhookParser extracts inbound messages, ad referrals, and status progression', () => {
  const payload = {
    object: 'whatsapp_business_account',
    entry: [{
      changes: [{
        field: 'messages',
        value: {
          metadata: { phone_number_id: '12345' },
          contacts: [{ wa_id: '919820451234', profile: { name: 'Rohan Deshmukh' } }],
          messages: [{
            id: 'wamid.test1',
            from: '919820451234',
            timestamp: '1700000000',
            type: 'text',
            text: { body: 'Is the 4BHK villa available?' },
            referral: {
              source_type: 'ad',
              headline: 'Solstice 4BHK Villa',
              ctwa_clid: 'ctwa_abc',
            },
          }],
          statuses: [{ id: 'wamid.out1', status: 'read', timestamp: '1700000100' }],
        },
      }],
    }],
  };

  const { inboundMessages, statuses } = parseWhatsAppWebhook(payload);
  assert.equal(inboundMessages.length, 1);
  assert.equal(inboundMessages[0].wamid, 'wamid.test1');
  assert.equal(inboundMessages[0].displayName, 'Rohan Deshmukh');
  assert.equal(inboundMessages[0].referral?.headline, 'Solstice 4BHK Villa');
  assert.equal(statuses.length, 1);
  assert.equal(statuses[0].status, 'read');

  assert.equal(shouldAdvanceMessageStatus('sent', 'delivered'), true);
  assert.equal(shouldAdvanceMessageStatus('read', 'sent'), false);
  assert.equal(shouldAdvanceMessageStatus('read', 'failed'), false);
  assert.equal(shouldAdvanceMessageStatus('sent', 'failed'), true);
});
