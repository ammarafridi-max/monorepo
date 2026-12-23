import { catchAsync } from '@travel-suite/utils';

export function createMetaAdsController({ service }) {
  const performer = (req) => req.user?.email || String(req.user?._id || 'unknown');
  const ok = (res, data, code = 200) => res.status(code).json({ status: 'success', data });
  const range = (req) => ({ from: req.query.from, to: req.query.to });

  return {
    getOverview: catchAsync(async (req, res) => ok(res, await service.getOverview(range(req)))),
    uploadMedia: catchAsync(async (req, res) => ok(res, await service.uploadMedia(req.file), 201)),
    createCampaign: catchAsync(async (req, res) => ok(res, await service.createCampaign(req.body, performer(req)), 201)),
    getStructure: catchAsync(async (req, res) => ok(res, await service.getStructure(req.params.id))),
    getPerformance: catchAsync(async (req, res) =>
      ok(res, await service.getPerformance(req.params.id, range(req))),
    ),
    saveCampaign: catchAsync(async (req, res) => ok(res, await service.saveCampaign(req.params.id, req.body, performer(req)))),
    setStatus: catchAsync(async (req, res) => ok(res, await service.setStatus(req.params.id, req.body?.status, performer(req)))),
    rename: catchAsync(async (req, res) => ok(res, await service.rename(req.params.id, req.body?.name, performer(req)))),
    updateSettings: catchAsync(async (req, res) => ok(res, await service.updateSettings(req.params.id, req.body, performer(req)))),
    remove: catchAsync(async (req, res) => ok(res, await service.remove(req.params.id, performer(req)))),
  };
}
