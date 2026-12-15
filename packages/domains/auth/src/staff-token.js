import { createPrivateKey, createPublicKey } from 'node:crypto';
import jwt from 'jsonwebtoken';

export const STAFF_TOKEN_ISSUER = 'travel-suite:staff';
export const STAFF_TOKEN_ALGORITHM = 'ES256';
const STAFF_TOKEN_TYPE = 'staff';

const readPem = (value) => value.replace(/\\n/g, '\n').trim();
const audienceFor = (organization) => `${STAFF_TOKEN_ISSUER}:${organization}`;

export function createStaffTokenSigner({ privateKey, ttlSeconds = 900 }) {
  const key = createPrivateKey(readPem(privateKey));
  if (key.asymmetricKeyType !== 'ec') throw new Error('The staff token signing key must be an EC P-256 private key.');

  return (user, organization) => {
    const token = jwt.sign({ type: STAFF_TOKEN_TYPE }, key, {
      algorithm: STAFF_TOKEN_ALGORITHM,
      subject: String(user._id),
      issuer: STAFF_TOKEN_ISSUER,
      audience: audienceFor(organization),
      expiresIn: ttlSeconds,
    });
    return { token, expiresAt: new Date(jwt.decode(token).exp * 1000) };
  };
}

export function createStaffTokenVerifier({ publicKey, organization }) {
  if (!organization) throw new Error('A staff token verifier needs the organization it serves.');
  const key = createPublicKey(readPem(publicKey));

  return (token) => {
    const decoded = jwt.verify(token, key, {
      algorithms: [STAFF_TOKEN_ALGORITHM],
      issuer: STAFF_TOKEN_ISSUER,
      audience: audienceFor(organization),
    });
    if (decoded.type !== STAFF_TOKEN_TYPE) throw new Error('Not a staff token.');
    return { id: decoded.sub, iat: decoded.iat };
  };
}

export function bearerToken(req) {
  return /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(req.get('authorization') ?? '')?.[1] ?? null;
}
