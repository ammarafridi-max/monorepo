import { tmpdir } from 'node:os';
import { Router } from 'express';
import multer from 'multer';

const upload = multer({
  storage: multer.diskStorage({ destination: tmpdir() }),
  limits: { fileSize: 100 * 1024 * 1024, files: 1 },
});

export function createMetaAdsRouterFromParts({ controller, auth }) {
  const router = Router();
  const { protect, restrictTo } = auth;

  router.use(protect, restrictTo('admin'));

  router.get('/overview', controller.getOverview);
  router.post('/media', upload.single('file'), controller.uploadMedia);
  router.post('/campaigns', controller.createCampaign);
  router.get('/campaigns/:id/structure', controller.getStructure);
  router.get('/campaigns/:id/performance', controller.getPerformance);
  router.post('/campaigns/:id/edit', controller.saveCampaign);
  router.post('/campaigns/:id/status', controller.setStatus);
  router.post('/campaigns/:id/rename', controller.rename);
  router.post('/campaigns/:id/settings', controller.updateSettings);
  router.post('/campaigns/:id/delete', controller.remove);

  return router;
}
