import { Router } from "express";
import { AppError } from "@travel-suite/utils";
import {
  createAdminUserSchema,
  updateAdminUserSchema,
  updateMyProfileSchema,
  adminSetPasswordSchema,
  normalizeMemberships,
} from "./validators.js";

function validate(schemaFn) {
  return (req, res, next) => {
    try {
      req.body = schemaFn(req.body);
      next();
    } catch (err) {
      next(err);
    }
  };
}

export function createAdminUsersRouterFromParts({ controller, auth, managesMemberships = false, readOnly = false, organizationKeys = new Set() }) {
  const router = Router();
  const { protect, restrictTo } = auth;

  const requireSuperAdmin = (req, res, next) => {
    if (readOnly) return next(new AppError('Staff accounts are managed in the central staff directory.', 403));
    if (managesMemberships && !req.user?.isSuperAdmin) {
      return next(new AppError('Only the Super Admin can change staff accounts.', 403));
    }
    next();
  };

  const withMemberships = (schemaFn) => (body = {}) => {
    const payload = schemaFn(body);
    if (managesMemberships && Object.prototype.hasOwnProperty.call(body, 'memberships')) {
      payload.memberships = normalizeMemberships(body.memberships, organizationKeys);
    }
    return payload;
  };

  // Public byline data for the blog. Must stay above the protect guard below.
  router.get("/authors", controller.getPublicAuthors);
  router.get("/authors/:slug", controller.getPublicAuthor);

  router.get("/me", protect, controller.getMe);
  router.patch("/me", protect, validate(updateMyProfileSchema), controller.updateMe);
  router.patch("/me/password", protect, controller.updateMyPassword);

  router.use(protect, restrictTo("admin"));

  // Must stay above /:username, which would otherwise capture it.
  router.get("/organizations", controller.getOrganizations);

  router
    .route("/")
    .get(controller.getAdminUsers)
    .post(requireSuperAdmin, validate(withMemberships(createAdminUserSchema)), controller.createAdminUser);

  router
    .route("/:username")
    .get(controller.getAdminUser)
    .patch(requireSuperAdmin, validate(withMemberships(updateAdminUserSchema)), controller.updateAdminUser)
    .delete(requireSuperAdmin, controller.deleteAdminUser);

  router.patch(
    "/:username/password",
    protect,
    restrictTo("admin"),
    requireSuperAdmin,
    validate(adminSetPasswordSchema),
    controller.adminSetUserPassword,
  );

  return router;
}
