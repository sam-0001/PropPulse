import express from 'express';
import {
  verifyWhatsAppWebhook,
  handleWhatsAppWebhook,
  handleGenericLeadWebhook,
} from '../controller/crmWebhookController.js';

const router = express.Router();

router.get('/whatsapp', verifyWhatsAppWebhook);
router.post('/whatsapp', handleWhatsAppWebhook);
router.post('/leads', handleGenericLeadWebhook);

export default router;
