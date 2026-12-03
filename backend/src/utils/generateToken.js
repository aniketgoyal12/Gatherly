import jwt from 'jsonwebtoken';
import { getSecretOrFallback } from './envGuard.js';

const getAccessSecret = () =>
  getSecretOrFallback('JWT_ACCESS_SECRET', 'gatherly_default_jwt_access_secret_32chars');

const getRefreshSecret = () =>
  getSecretOrFallback('JWT_REFRESH_SECRET', 'gatherly_default_jwt_refresh_secret_64chars');

export const generateAccessToken = (userId, role, tokenVersion = 0) => {
  return jwt.sign({ id: userId, role, tv: tokenVersion }, getAccessSecret(), {
    expiresIn: '15m',
  });
};

export const generateRefreshToken = (userId, tokenVersion = 0) => {
  return jwt.sign({ id: userId, tv: tokenVersion }, getRefreshSecret(), {
    expiresIn: '7d',
  });
};

export const verifyAccessToken = (token) => {
  return jwt.verify(token, getAccessSecret());
};

export const verifyRefreshToken = (token) => {
  return jwt.verify(token, getRefreshSecret());
};

export default {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
};
