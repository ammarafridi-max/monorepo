import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AppError } from '@travel-suite/utils';
import { createLoginThrottleFromDb } from './login-throttle.js';

function validate(schema) {
  return (req, _res, next) => {
    try {
      req.body = schema(req.body);
      next();
    } catch (err) {
      next(err instanceof AppError ? err : new AppError(err.message || 'Invalid request data', 400));
    }
  };
}

const loginLimiter = rateLimit({
  max: 30,
  windowMs: 15 * 60 * 1000,
  skipSuccessfulRequests: true,
  message: 'Too many login attempts. Please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
});

const otpRequestLimiter = rateLimit({
  max: 10,
  windowMs: 15 * 60 * 1000,
  message: 'Too many code requests. Please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerifyLimiter = rateLimit({
  max: 20,
  windowMs: 15 * 60 * 1000,
  skipSuccessfulRequests: true,
  message: 'Too many attempts. Please try again in 15 minutes.',
  standardHeaders: true,
  legacyHeaders: false,
});

export function createAuthRouterFromParts({ controller, middleware, validators, db, logger, loginOnly = false, issuesStaffTokens = false }) {
  const { protect } = middleware;
  const loginThrottle = createLoginThrottleFromDb({ db, logger });
  const { loginSchema, updatePasswordSchema, updateCurrentAdminSchema, otpRequestSchema, otpVerifySchema, forgotPasswordSchema, resetPasswordSchema } = validators;
  const router = Router();

  // loginThrottle.guard must stay after validate(loginSchema): it keys on the normalized req.body.email.
  router.post('/login',  loginLimiter, validate(loginSchema), loginThrottle.guard, controller.login);
  router.post('/otp/request', otpRequestLimiter, validate(otpRequestSchema), controller.requestOtp);
  router.post('/otp/verify',  otpVerifyLimiter,  validate(otpVerifySchema),  loginThrottle.releaseOnSuccess, controller.verifyOtp);

  if (loginOnly) return router;

  router.post('/password/forgot', otpRequestLimiter, validate(forgotPasswordSchema), controller.forgotPassword);
  router.post('/password/reset',  otpVerifyLimiter,  validate(resetPasswordSchema),  loginThrottle.releaseOnSuccess, controller.resetPassword);

  router.post('/logout', controller.logout);
  router.get('/logout',  controller.logout);

  router.get('/me',             protect, controller.currentUserInfo);
  router.patch('/me',           protect, validate(updateCurrentAdminSchema), controller.updateCurrentUser);
  router.patch('/update-password', protect, validate(updatePasswordSchema), controller.updatePassword);
  if (issuesStaffTokens) router.post('/organization-token', protect, controller.issueOrganizationToken);

  return router;
}
