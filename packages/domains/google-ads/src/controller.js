import { catchAsync } from '@travel-suite/utils';

export function createGoogleAdsController({ service, account }) {
  const performer = (req) => req.user?.email || String(req.user?._id || 'unknown');
  const ok = (res, data, code = 200) => res.status(code).json({ status: 'success', data });

  const range = (req) => ({ from: req.query.from, to: req.query.to });

  return {
    getNegatives: catchAsync(async (req, res) => ok(res, await account.getNegatives())),
    createNegativeList: catchAsync(async (req, res) => ok(res, await account.createNegativeList(req.body, performer(req)), 201)),
    saveNegativeList: catchAsync(async (req, res) => ok(res, await account.saveNegativeList(req.params.id, req.body, performer(req)))),
    removeNegativeList: catchAsync(async (req, res) => ok(res, await account.removeNegativeList(req.params.id, performer(req)))),
    saveCampaignNegatives: catchAsync(async (req, res) => ok(res, await account.saveCampaignNegatives(req.params.id, req.body, performer(req)))),
    excludeSearch: catchAsync(async (req, res) => ok(res, await account.addCampaignNegative(req.params.id, req.body, performer(req)))),
    getSearchTerms: catchAsync(async (req, res) => ok(res, await account.getSearchTerms(req.params.id, range(req)))),
    getKeywordStats: catchAsync(async (req, res) => ok(res, await account.getKeywordStats(req.params.id, range(req)))),
    getBilling: catchAsync(async (req, res) => ok(res, await account.getBilling())),
    getOverview: catchAsync(async (req, res) => ok(res, await service.getOverview({ from: req.query.from, to: req.query.to }))),
    uploadImage: catchAsync(async (req, res) => ok(res, await service.uploadImage(req.file), 201)),
    createCampaign: catchAsync(async (req, res) => ok(res, await service.createCampaign(req.body, performer(req)), 201)),
    getStructure: catchAsync(async (req, res) => ok(res, await service.getStructure(req.params.id))),
    getPerformance: catchAsync(async (req, res) =>
      ok(res, await service.getPerformance(req.params.id, { from: req.query.from, to: req.query.to })),
    ),
    saveCampaign: catchAsync(async (req, res) => ok(res, await service.saveCampaign(req.params.id, req.body, performer(req)))),
    setStatus: catchAsync(async (req, res) => ok(res, await service.setStatus(req.params.id, req.body?.status, performer(req)))),
    rename: catchAsync(async (req, res) => ok(res, await service.rename(req.params.id, req.body?.name, performer(req)))),
    updateSettings: catchAsync(async (req, res) => ok(res, await service.updateSettings(req.params.id, req.body, performer(req)))),
    remove: catchAsync(async (req, res) => ok(res, await service.remove(req.params.id, performer(req)))),
  };
}
