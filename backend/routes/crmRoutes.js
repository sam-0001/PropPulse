import express from 'express';
import {
  getCrmOverview,
  listCrmContacts,
  getCrmContact,
  createCrmContact,
  updateCrmContact,
  deleteCrmContact,
  importCrmContacts,
  listCrmConversations,
  getCrmMessages,
  sendCrmMessage,
  listCrmDeals,
  createCrmDeal,
  updateCrmDeal,
  deleteCrmDeal,
  promoteWebsiteLead,
  listQuickReplies,
  createQuickReply,
  deleteQuickReply,
  getCrmConfig,
  updateCrmConfig,
} from '../controller/crmController.js';

const router = express.Router();

router.get('/overview', getCrmOverview);

router.get('/contacts', listCrmContacts);
router.post('/contacts', createCrmContact);
router.post('/contacts/import', importCrmContacts);
router.get('/contacts/:id', getCrmContact);
router.put('/contacts/:id', updateCrmContact);
router.delete('/contacts/:id', deleteCrmContact);

router.get('/conversations', listCrmConversations);
router.get('/conversations/:contactId/messages', getCrmMessages);
router.post('/conversations/:contactId/send', sendCrmMessage);

router.get('/deals', listCrmDeals);
router.post('/deals', createCrmDeal);
router.put('/deals/:id', updateCrmDeal);
router.delete('/deals/:id', deleteCrmDeal);

router.post('/leads/promote', promoteWebsiteLead);

router.get('/quick-replies', listQuickReplies);
router.post('/quick-replies', createQuickReply);
router.delete('/quick-replies/:id', deleteQuickReply);

router.get('/config', getCrmConfig);
router.put('/config', updateCrmConfig);

export default router;
