import bcrypt from 'bcrypt';
import crypto from 'crypto';
import User from '../models/User.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateAccessToken, generateRefreshToken, verifyRefreshToken } from '../utils/generateToken.js';
import { isProduction } from '../utils/envGuard.js';
import { sendPasswordResetEmail, sendVerificationEmail } from '../services/emailService.js';

const getClientBaseUrl = () => process.env.CLIENT_URL || 'http://localhost:5173';

const extractPhoneDigits = (raw = '') => String(raw).replace(/\D/g, '');

const buildPhoneMatchRegex = (digits) => {
  const target = digits.length > 10 ? digits.slice(-10) : digits;
  return new RegExp(`^(\\+?91|0)?\\D*${target.split('').join('\\D*')}$`);
};

const findUserByIdentifier = async (rawIdentifier) => {
  const trimmed = String(rawIdentifier || '').trim();
  if (!trimmed) return { user: null, identifierType: 'email' };

  if (trimmed.includes('@')) {
    const lower = trimmed.toLowerCase();
    const normalizedEmail = lower.replace(/@gatherly\.test$/, '@gatherly.com');
    const user = await User.findOne({
      $or: [{ email: lower }, { email: normalizedEmail }],
    });
    return { user, identifierType: 'email', normalizedValue: lower };
  }

  const digits = extractPhoneDigits(trimmed);
  if (digits.length < 10) {
    throw new ApiError(400, 'Please enter a valid 10-digit mobile number or email address.');
  }
  const last10 = digits.slice(-10);
  const user = await User.findOne({
    $or: [{ phone: trimmed }, { phone: { $regex: buildPhoneMatchRegex(last10) } }],
  });
  return { user, identifierType: 'phone', normalizedValue: `+91 ${last10.slice(0, 5)} ${last10.slice(5)}` };
};

/**
 * Check whether an Email or Phone Number already has an account (/api/v1/auth/check-identifier)
 */
export const checkIdentifier = asyncHandler(async (req, res) => {
  const { identifier } = req.body;
  const { user, identifierType, normalizedValue } = await findUserByIdentifier(identifier);

  if (!user) {
    return res.status(200).json(
      new ApiResponse(
        200,
        {
          exists: false,
          identifierType,
          normalizedValue,
        },
        'No account found for this identifier. Redirect to sign up.'
      )
    );
  }

  if (user.accountStatus === 'suspended') {
    throw new ApiError(403, 'Your account has been suspended. Please contact platform support.');
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        exists: true,
        identifierType,
        displayName: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      'Account found. Proceed to password verification.'
    )
  );
});

/**
 * Register User (Workflow 2)
 * Attendees, organizers, and vendor organisations sign up directly with accountStatus active.
 * Staff and Super Admin accounts cannot self-signup.
 */
export const register = asyncHandler(async (req, res) => {
  const { name, email, password, phone, role = 'attendee', interests } = req.body;

  // Security guard: Only attendee, organizer, and vendor allowed for public registration
  const allowedRegistrationRoles = ['attendee', 'organizer', 'vendor'];
  const userRole = allowedRegistrationRoles.includes(role) ? role : 'attendee';

  // 1. Check duplicate email
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new ApiError(409, 'Email is already registered. Please log in.');
  }

  // Optional duplicate phone check
  let normalizedPhone = phone ? String(phone).trim() : null;
  if (normalizedPhone) {
    const digits = extractPhoneDigits(normalizedPhone);
    if (digits.length >= 10) {
      const last10 = digits.slice(-10);
      const existingPhoneUser = await User.findOne({
        phone: { $regex: buildPhoneMatchRegex(last10) },
      });
      if (existingPhoneUser) {
        throw new ApiError(409, 'Mobile number is already linked to an account. Please log in.');
      }
      normalizedPhone = `+91 ${last10.slice(0, 5)} ${last10.slice(5)}`;
    }
  }

  // 2. Hash password with bcrypt
  const salt = await bcrypt.genSalt(12);
  const passwordHash = await bcrypt.hash(password, salt);

  // 3. Generate verification token & persist hash + 24h TTL on MongoDB User
  const verificationToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(verificationToken).digest('hex');

  // 4. Save user in MongoDB (Organizers & Vendors are active; events need Super Admin approval)
  const user = await User.create({
    name,
    email: email.toLowerCase(),
    passwordHash,
    phone: normalizedPhone,
    role: userRole,
    interests: interests || [],
    accountStatus: 'active',
    isEmailVerified: false,
    emailVerificationToken: tokenHash,
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  // Non-blocking verification email dispatch
  sendVerificationEmail({
    to: user.email,
    name: user.name,
    verifyUrl: `${getClientBaseUrl()}/verify-email/${verificationToken}`,
  }).catch((err) => console.warn('[Auth] Verification email dispatch warning:', err.message));

  // 5. Generate JWT tokens bound to tokenVersion
  const accessToken = generateAccessToken(user._id, user.role, user.tokenVersion);
  const refreshToken = generateRefreshToken(user._id, user.tokenVersion);

  // Set HTTP-only cookie for refresh token
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          accountStatus: user.accountStatus,
          isEmailVerified: user.isEmailVerified,
        },
        accessToken,
        ...(!isProduction() ? { verificationToken } : {}),
      },
      'Registration successful'
    )
  );
});

/**
 * Login User (Supports Email or Mobile Number) (Workflow 2)
 */
export const login = asyncHandler(async (req, res) => {
  const { email, identifier, password } = req.body;
  const loginIdentifier = (identifier || email || '').trim();

  // 1. Check credentials by email or mobile number (supports .test alias for seeded accounts)
  const { user } = await findUserByIdentifier(loginIdentifier);
  if (!user) {
    throw new ApiError(401, 'Invalid credentials. Account not found.');
  }

  let isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  // Non-production developer convenience only: allow 'password123' alias for seeded 'Password@123'
  if (!isPasswordValid && !isProduction() && (password === 'password123' || password === 'Password@123')) {
    isPasswordValid = await bcrypt.compare('Password@123', user.passwordHash);
  }

  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid password. Please try again.');
  }

  // 2. Check if account is suspended
  if (user.accountStatus === 'suspended') {
    throw new ApiError(403, 'Your account has been suspended. Please contact platform support.');
  }

  // 3. Generate and issue JWT bound to current tokenVersion
  const accessToken = generateAccessToken(user._id, user.role, user.tokenVersion ?? 0);
  const refreshToken = generateRefreshToken(user._id, user.tokenVersion ?? 0);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  // Calculate default redirect path
  let redirectDashboard = '/';
  if (user.role === 'organizer') redirectDashboard = '/organizer';
  else if (user.role === 'vendor') redirectDashboard = '/vendor';
  else if (user.role === 'super_admin') redirectDashboard = '/admin';
  else if (user.role === 'staff') redirectDashboard = '/staff';

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          accountStatus: user.accountStatus,
          isEmailVerified: user.isEmailVerified,
          mustChangePassword: user.mustChangePassword,
        },
        accessToken,
        redirectDashboard,
      },
      'Login successful'
    )
  );
});

/**
 * Logout User — revokes active token family via tokenVersion increment
 */
export const logout = asyncHandler(async (req, res) => {
  if (req.user?._id) {
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
  }
  res.clearCookie('refreshToken');
  return res.status(200).json(new ApiResponse(200, null, 'Logged out successfully'));
});

/**
 * Refresh Access Token
 */
export const refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;

  if (!token) {
    throw new ApiError(401, 'Refresh token missing. Please log in again.');
  }

  try {
    const decoded = verifyRefreshToken(token);
    const user = await User.findById(decoded.id);

    if (!user || user.accountStatus === 'suspended') {
      throw new ApiError(403, 'User account invalid or suspended.');
    }

    if ((decoded.tv ?? 0) !== (user.tokenVersion ?? 0)) {
      throw new ApiError(401, 'Refresh session has been revoked. Please log in again.');
    }

    const newAccessToken = generateAccessToken(user._id, user.role, user.tokenVersion ?? 0);
    return res.status(200).json(
      new ApiResponse(200, { accessToken: newAccessToken }, 'Token refreshed successfully')
    );
  } catch (error) {
    throw new ApiError(403, 'Invalid or expired refresh token');
  }
});

/**
 * Forgot Password - Persist hashed reset token with 15m TTL & dispatch email
 */
export const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() });

  if (!user) {
    return res.status(200).json(
      new ApiResponse(200, null, 'If this email is registered, a password reset link has been dispatched.')
    );
  }

  const resetToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');

  user.passwordResetToken = tokenHash;
  user.passwordResetExpires = new Date(Date.now() + 15 * 60 * 1000);
  await user.save();

  sendPasswordResetEmail({
    to: user.email,
    name: user.name,
    resetUrl: `${getClientBaseUrl()}/reset-password/${resetToken}`,
  }).catch((err) => console.warn('[Auth] Password reset email warning:', err.message));

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        message: 'If this email is registered, password reset instructions have been sent.',
        ...(!isProduction() ? { resetToken } : {}),
      },
      'Password reset instructions sent to email.'
    )
  );
});

/**
 * Reset Password — verifies SHA-256 hash + TTL strictly & revokes all old sessions
 */
export const resetPassword = asyncHandler(async (req, res) => {
  const { resetToken, newPassword } = req.body;

  const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: new Date() },
  });

  if (!user) {
    throw new ApiError(400, 'Expired or invalid password reset link.');
  }

  const salt = await bcrypt.genSalt(12);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  user.passwordResetToken = null;
  user.passwordResetExpires = null;
  user.mustChangePassword = false;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  res.clearCookie('refreshToken');

  return res.status(200).json(
    new ApiResponse(200, null, 'Password reset successful. You may now log in with your new credentials.')
  );
});

/**
 * Verify Email Endpoint — strict SHA-256 hash + 24h TTL validation
 */
export const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  if (!token) {
    throw new ApiError(400, 'Verification token is required.');
  }

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    emailVerificationToken: tokenHash,
    $or: [{ emailVerificationExpires: { $gt: new Date() } }, { emailVerificationExpires: null }],
  });

  if (!user) {
    throw new ApiError(400, 'Invalid or expired email verification link.');
  }

  user.isEmailVerified = true;
  user.emailVerificationToken = null;
  user.emailVerificationExpires = null;
  await user.save();

  return res.status(200).json(
    new ApiResponse(200, { email: user.email, isEmailVerified: true }, 'Email verified successfully.')
  );
});

/**
 * Update Profile (/api/v1/auth/profile)
 */
export const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone, interests } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  if (name) user.name = name;
  if (phone !== undefined) user.phone = phone;
  if (interests) user.interests = interests;

  await user.save();

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          interests: user.interests,
          accountStatus: user.accountStatus,
          isEmailVerified: user.isEmailVerified,
        },
      },
      'Profile updated successfully.'
    )
  );
});

/**
 * Change Password (/api/v1/auth/change-password)
 */
export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const user = await User.findById(req.user._id);

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const isPasswordValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  const salt = await bcrypt.genSalt(12);
  user.passwordHash = await bcrypt.hash(newPassword, salt);
  user.mustChangePassword = false;
  user.tokenVersion = (user.tokenVersion || 0) + 1;
  await user.save();

  // Reissue fresh tokens for the current caller while revoking prior sessions elsewhere
  const freshAccess = generateAccessToken(user._id, user.role, user.tokenVersion);
  const freshRefresh = generateRefreshToken(user._id, user.tokenVersion);

  res.cookie('refreshToken', freshRefresh, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(200).json(
    new ApiResponse(200, { accessToken: freshAccess }, 'Password updated successfully.')
  );
});

/**
 * Get Current Profile (/api/v1/auth/me)
 */
export const getMe = asyncHandler(async (req, res) => {
  return res.status(200).json(
    new ApiResponse(200, { user: req.user }, 'Current user profile fetched')
  );
});

export default {
  checkIdentifier,
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyEmail,
  updateProfile,
  changePassword,
  getMe,
};
