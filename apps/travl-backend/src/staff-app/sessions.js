import { createHash, randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import { AppError } from '@travel-suite/utils';
import { getOrRegisterModel } from '@travel-suite/utils/model';

const hash = (token) => createHash('sha256').update(token).digest('hex');
const passwordVersion = (user) => user.passwordChangedAt ?? new Date(0);

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, required: true },
  passwordVersion: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
});
sessionSchema.index({ tokenHash: 1 }, { unique: true });
sessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export function createStaffAppSessions({ db, getAdminUser, organizationsOf, sessionDays }) {
  const Session = getOrRegisterModel(db, 'staff-app-session', sessionSchema);
  const publicUser = (user) => ({
    id: user._id, name: user.name, email: user.email, isSuperAdmin: Boolean(user.isSuperAdmin),
    organizations: organizationsOf(user),
  });

  const issue = async (user) => {
    if (!organizationsOf(user).length) throw new AppError('This staff account has no organization access.', 403);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + sessionDays * 86_400_000);
    await Session.create({ tokenHash: hash(token), userId: user._id, passwordVersion: passwordVersion(user), expiresAt });
    return { token, expiresAt, user: publicUser(user) };
  };

  const protect = async (req, _res, next) => {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization') ?? '')?.[1];
    const session = token && await Session.findOne({ tokenHash: hash(token), expiresAt: { $gt: new Date() } }).lean();
    const user = session && await getAdminUser().findById(session.userId).select('+passwordChangedAt');
    if (!user || user.status === 'INACTIVE' || +passwordVersion(user) !== +session.passwordVersion || !organizationsOf(user).length) {
      throw new AppError('Sign in again to use the staff app.', 401);
    }
    req.staffSession = session;
    req.staffUser = user;
    next();
  };

  const revoke = (session) => Session.deleteOne({ _id: session._id });

  return { Session, issue, protect, revoke, publicUser };
}
