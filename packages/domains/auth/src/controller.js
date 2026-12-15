import { AppError, catchAsync } from '@travel-suite/utils';
import { createOrganizationAccess } from './access.js';

export function createAuthController({ service, otpService, jwtUtils, access, issueSession, signStaffToken, tokenOrganizations = [] }) {
  const { signToken, createCookieOptions } = jwtUtils;

  const authorize = (user) => {
    const role = access.roleOf(user);
    if (!role) throw new AppError('This account has no access to this dashboard.', 403);
    user.role = role;
    return user;
  };

  const sendToken = (user, statusCode, res) => {
    const token = signToken(user._id, user.role);
    res.cookie('jwt', token, createCookieOptions());
    const userObj = user.toObject();
    delete userObj.password;
    delete userObj.passwordChangedAt;
    res.status(statusCode).json({ status: 'success', data: userObj });
  };

  const login = catchAsync(async (req, res) => {
    const user = authorize(await service.login(req.body));
    if (issueSession) return res.json({ status: 'success', data: await issueSession(user) });
    sendToken(user, 200, res);
  });

  const requestOtp = catchAsync(async (req, res) => {
    await otpService.requestOtp({ email: req.body.email, ip: req.ip });
    res.status(200).json({
      status: 'success',
      message: 'If that email belongs to an admin account, a code is on its way.',
    });
  });

  const verifyOtp = catchAsync(async (req, res) => {
    const user = authorize(await otpService.verifyOtp({ email: req.body.email, code: req.body.code }));
    if (issueSession) return res.json({ status: 'success', data: await issueSession(user) });
    sendToken(user, 200, res);
  });

  const forgotPassword = catchAsync(async (req, res) => {
    await otpService.requestOtp({ email: req.body.email, ip: req.ip, purpose: 'reset' });
    res.status(200).json({
      status: 'success',
      message: 'If that email belongs to an admin account, a reset code is on its way.',
    });
  });

  const resetPassword = catchAsync(async (req, res) => {
    const user = await otpService.verifyOtp({
      email: req.body.email,
      code: req.body.code,
      purpose: 'reset',
      onVerified: (verified) =>
        service.resetPassword({ userId: verified._id, password: req.body.password }),
    });
    sendToken(authorize(user), 200, res);
  });

  const logout = catchAsync(async (req, res) => {
    res.cookie('jwt', '', { ...createCookieOptions(), expires: new Date(0) });
    res.status(200).json({ status: 'success', message: 'You have been logged out.' });
  });

  const updatePassword = catchAsync(async (req, res) => {
    const user = await service.updatePassword({
      userId: req.user.id,
      passwordCurrent: req.body.passwordCurrent || req.body.currentPassword,
      passwordNew: req.body.password,
    });
    sendToken(authorize(user), 200, res);
  });

  const currentUserInfo = catchAsync(async (req, res) => {
    const user = authorize(await service.getCurrentUser(req.user.id));
    res.status(200).json({ status: 'success', message: 'Admin user data fetched successfully', data: user });
  });

  const updateCurrentUser = catchAsync(async (req, res) => {
    const user = authorize(await service.updateCurrentUser(req.user.id, req.body));
    res.status(200).json({ status: 'success', message: 'Admin user updated successfully', data: user });
  });

  const issueOrganizationToken = catchAsync(async (req, res) => {
    if (req.authenticatedVia !== 'cookie') throw new AppError('Sign in to request an organization token.', 401);
    const { organization } = req.body ?? {};
    if (typeof organization !== 'string' || !tokenOrganizations.includes(organization)) {
      throw new AppError('Unknown organization.', 400);
    }
    const role = createOrganizationAccess({
      organization,
      allowLegacyRole: organization === access.organization,
    }).roleOf(req.user);
    if (!role) throw new AppError('You are not a member of this organization.', 403);
    const { token, expiresAt } = signStaffToken(req.user, organization);
    res.status(200).json({ status: 'success', data: { token, expiresAt, organization, role } });
  });

  return { login, requestOtp, verifyOtp, forgotPassword, resetPassword, logout, updatePassword, currentUserInfo, updateCurrentUser, issueOrganizationToken };
}
