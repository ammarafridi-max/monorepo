import { createHash, randomBytes } from 'node:crypto';
import { AppError } from '@travel-suite/utils';

const hash = (token) => createHash('sha256').update(token).digest('hex');
const staffRoles = ['admin', 'agent'];
const passwordVersion = (user) => user.passwordChangedAt ?? new Date(0);

export function createInboxSessions({ Session, getAdminUser, roleOf, organizationsOf = () => [], scope, sessionDays }) {
  const publicUser = (user) => ({ id: user._id, name: user.name, email: user.email, organizations: organizationsOf(user) });
  const eligible = (user) => Boolean(user) && staffRoles.includes(roleOf(user));

  const issue = async (user) => {
    if (!eligible(user)) throw new AppError('This staff account has no inbox access.', 403);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + sessionDays * 86_400_000);
    await Session.create({
      ...scope, tokenHash: hash(token), expiresAt, userId: user._id, passwordVersion: passwordVersion(user),
    });
    return { token, expiresAt, user: publicUser(user) };
  };

  const sessionUser = async (session) => {
    if (!session || session.expiresAt <= new Date()) return null;
    const user = await getAdminUser().findById(session.userId).select('+passwordChangedAt').lean();
    return eligible(user) && +passwordVersion(user) === +session.passwordVersion ? publicUser(user) : null;
  };

  const protect = async (req, _res, next) => {
    const token = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization') ?? '')?.[1];
    const session = token && await Session.findOne({ ...scope, tokenHash: hash(token), expiresAt: { $gt: new Date() } }).lean();
    const user = await sessionUser(session);
    if (!user) throw new AppError('Sign in again to access the inbox.', 401);
    req.inboxSession = session;
    req.inboxUser = user;
    next();
  };

  const revoke = (session) => Session.deleteOne({ ...scope, _id: session._id });

  const registerDevice = async (session, pushToken) => {
    if (typeof pushToken !== 'string' || !/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]{1,200}\]$/.test(pushToken)) {
      throw new AppError('Invalid push token.', 400);
    }
    await Session.db.transaction(async (transaction) => {
      await Session.updateMany({ ...scope, _id: { $ne: session._id }, pushToken }, {
        $unset: { pushToken: 1 },
      }, { session: transaction });
      const result = await Session.updateOne({ ...scope, _id: session._id }, { $set: { pushToken } }, { session: transaction });
      if (!result.matchedCount) throw new AppError('Sign in again to access the inbox.', 401);
    });
  };

  const unregisterDevice = (session) => Session.updateOne({ ...scope, _id: session._id }, { $unset: { pushToken: 1 } });

  return { issue, protect, revoke, registerDevice, unregisterDevice, sessionUser };
}
