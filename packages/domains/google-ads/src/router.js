import { Router } from 'express';
import multer from 'multer';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });

export function createGoogleAdsRouterFromParts({ controller, auth }) {
  const router = Router();
  const { protect, restrictTo } = auth;

  router.use(protect, restrictTo('admin'));

  router.get('/overview', controller.getOverview);
  router.get('/billing', controller.getBilling);
  router.get('/negative-keywords', controller.getNegatives);
  router.post('/negative-keywords/lists', controller.createNegativeList);
  router.post('/negative-keywords/lists/:id', controller.saveNegativeList);
  router.post('/negative-keywords/lists/:id/delete', controller.removeNegativeList);
  router.post('/negative-keywords/campaigns/:id', controller.saveCampaignNegatives);
  router.post('/images', upload.single('file'), controller.uploadImage);
  router.post('/campaigns', controller.createCampaign);
  router.get('/campaigns/:id/structure', controller.getStructure);
  router.get('/campaigns/:id/performance', controller.getPerformance);
  router.get('/campaigns/:id/search-terms', controller.getSearchTerms);
  router.get('/campaigns/:id/keywords', controller.getKeywordStats);
  router.post('/campaigns/:id/exclude', controller.excludeSearch);
  router.post('/campaigns/:id/edit', controller.saveCampaign);
  router.post('/campaigns/:id/status', controller.setStatus);
  router.post('/campaigns/:id/rename', controller.rename);
  router.post('/campaigns/:id/settings', controller.updateSettings);
  router.post('/campaigns/:id/delete', controller.remove);

  return router;
}
