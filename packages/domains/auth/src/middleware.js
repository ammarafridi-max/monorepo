import { AppError, catchAsync } from '@travel-suite/utils';
import { CSRF_HEADER, hasCsrfHeader, isStateChangingMethod } from '@travel-suite/utils/csrf';
import { bearerToken } from './staff-token.js';

export function createAdminAuthMiddleware({ AdminUser, verifyToken, verifyStaffToken, access }) {
  const readSession = (req, { requireCsrf }) => {
    const bearer = verifyStaffToken && bearerToken(req);
    if (bearer) {
      try {
        return { session: { ...verifyStaffToken(bearer), via: 'staff-token' } };
      } catch {
        return { error: new AppError('Invalid or expired token.', 401) };
      }
    }

    const token = req.cookies?.jwt;
    if (!token || token === 'loggedout') return { error: new AppError('You need to login to access this route.', 401) };
    if (requireCsrf && isStateChangingMethod(req.method) && !hasCsrfHeader(req)) {
      return { error: new AppError(`Missing ${CSRF_HEADER} header.`, 403) };
    }

    let decoded;
    try {
      decoded = verifyToken(token);
    } catch {
      return { error: new AppError('Invalid or expired token.', 401) };
    }
    if (decoded.type !== 'admin') return { error: new AppError('Invalid session type.', 401) };
    return { session: { id: decoded.id, iat: decoded.iat, via: 'cookie' } };
  };

  const loadUser = async ({ id, iat }) => {
    const currentUser = await AdminUser.findById(id).select('+passwordChangedAt');
    if (!currentUser || currentUser.status === 'INACTIVE') {
      return { error: new AppError('The user belonging to this token does not exist.', 401) };
    }

    if (currentUser.passwordChangedAt) {
      const changedAt = Math.floor(currentUser.passwordChangedAt.getTime() / 1000);
      if (iat < changedAt) return { error: new AppError('Password was recently changed. Please log in again.', 401) };
    }

    const role = access.roleOf(currentUser);
    if (!role) return { error: new AppError('You no longer have access to this dashboard.', 401) };
    currentUser.role = role;
    return { user: currentUser };
  };

  const protect = catchAsync(async (req, res, next) => {
    const { session, error } = readSession(req, { requireCsrf: true });
    if (error) return next(error);

    const { user, error: userError } = await loadUser(session);
    if (userError) return next(userError);

    req.user = user;
    req.authenticatedVia = session.via;
    res.locals.user = user;
    next();
  });

  const identify = async (req, res, next) => {
    try {
      const { session } = readSession(req, { requireCsrf: false });
      if (!session) return next();
      const { user } = await loadUser(session);
      if (user) {
        req.user = user;
        res.locals.user = user;
      }
    } catch {
    }
    return next();
  };

  const restrictTo = (...roles) => (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  };

  return { protect, identify, restrictTo };
}
