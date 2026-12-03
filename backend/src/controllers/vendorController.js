import mongoose from 'mongoose';
import Vendor from '../models/Vendor.js';
import VendorReview from '../models/VendorReview.js';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import ApiResponse from '../utils/apiResponse.js';
import ApiError from '../utils/apiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { emitToRoom } from '../config/socket.js';
import { sendTenderUpdateEmail } from '../services/emailService.js';
import { recordAuditLog } from '../utils/auditLogger.js';
import { uploadBufferToCloudinary } from '../config/cloudinary.js';

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Get authenticated vendor's own B2B organisation profile
 * GET /api/v1/vendors/me
 */
export const getMyVendorProfile = asyncHandler(async (req, res) => {
  const vendor = await Vendor.findOne({ userId: req.user._id });
  return res.status(200).json(
    new ApiResponse(
      200,
      {
        vendor: vendor || null,
        profileComplete: Boolean(vendor),
      },
      vendor ? 'Vendor profile fetched' : 'Vendor onboarding profile not created yet'
    )
  );
});

/**
 * Create or update authenticated vendor's B2B organisation profile
 * PUT /api/v1/vendors/me
 */
export const upsertMyVendorProfile = asyncHandler(async (req, res) => {
  const {
    companyName,
    tagline,
    registrationType,
    serviceCategories,
    serviceCities,
    yearsOfExperience,
    teamSize,
    gstNumber,
    contactPhone,
    websiteOrDeckUrl,
    minProjectBudget,
    services,
    portfolioItems,
  } = req.body;

  let vendor = await Vendor.findOne({ userId: req.user._id });
  const isNew = !vendor;

  if (!vendor) {
    vendor = new Vendor({
      userId: req.user._id,
      verificationStatus: 'pending',
    });
  } else if (vendor.verificationStatus === 'rejected') {
    // Re-queue for review if a rejected organisation updates its profile details
    vendor.verificationStatus = 'pending';
  }

  vendor.companyName = companyName;
  vendor.name = companyName;
  vendor.tagline = tagline ?? vendor.tagline;
  vendor.registrationType = registrationType ?? vendor.registrationType;
  vendor.serviceCategories = serviceCategories;
  vendor.category = serviceCategories[0] || vendor.category;
  vendor.serviceCities = serviceCities;
  vendor.location = serviceCities[0] || vendor.location;
  vendor.yearsOfExperience = yearsOfExperience ?? vendor.yearsOfExperience;
  vendor.teamSize = teamSize ?? vendor.teamSize;
  vendor.gstNumber = gstNumber ?? vendor.gstNumber;
  vendor.contactPhone = contactPhone ?? vendor.contactPhone;
  vendor.websiteOrDeckUrl = websiteOrDeckUrl ?? vendor.websiteOrDeckUrl;
  vendor.minProjectBudget = minProjectBudget ?? vendor.minProjectBudget;
  vendor.services = services?.length ? services : serviceCategories;
  if (portfolioItems !== undefined) {
    vendor.portfolioItems = portfolioItems;
  }

  await vendor.save();

  return res.status(isNew ? 201 : 200).json(
    new ApiResponse(
      isNew ? 201 : 200,
      { vendor },
      isNew ? 'Vendor organisation profile created' : 'Vendor organisation profile updated'
    )
  );
});

/**
 * Browse / filter registered vendor organisations
 * GET /api/v1/vendors
 */
export const getVendors = asyncHandler(async (req, res) => {
  const {
    category,
    serviceCategory,
    location,
    city,
    verificationStatus,
    registrationType,
    search,
    page = 1,
    limit = 20,
  } = req.query;

  const query = {};
  const catFilter = serviceCategory || category;
  const cityFilter = city || location;

  if (catFilter && catFilter !== 'All') {
    const catRx = new RegExp(escapeRegex(catFilter.trim()), 'i');
    query.$or = [{ serviceCategories: catRx }, { category: catRx }];
  }

  if (cityFilter && cityFilter !== 'All') {
    const cityRx = new RegExp(escapeRegex(cityFilter.trim()), 'i');
    query.$and = query.$and || [];
    query.$and.push({ $or: [{ serviceCities: cityRx }, { location: cityRx }] });
  }

  if (verificationStatus && ['pending', 'verified', 'rejected'].includes(verificationStatus)) {
    query.verificationStatus = verificationStatus;
  }

  if (registrationType) {
    query.registrationType = registrationType;
  }

  if (search && search.trim()) {
    const searchRx = new RegExp(escapeRegex(search.trim()), 'i');
    query.$and = query.$and || [];
    query.$and.push({
      $or: [
        { companyName: searchRx },
        { name: searchRx },
        { tagline: searchRx },
      ],
    });
  }

  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;

  const [total, vendors] = await Promise.all([
    Vendor.countDocuments(query),
    Vendor.find(query)
      .sort({ rating: -1, completedContracts: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
  ]);

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        vendors,
        pagination: {
          total,
          page: pageNum,
          pages: Math.ceil(total / limitNum),
        },
      },
      'Vendors fetched'
    )
  );
});

/**
 * Get public organisation details and recent host reviews
 * GET /api/v1/vendors/:id
 */
export const getVendorById = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid vendor ID format');
  }

  const vendor = await Vendor.findById(id).populate('userId', 'name email isEmailVerified');
  if (!vendor) {
    throw new ApiError(404, 'Vendor organisation not found');
  }

  const reviews = await VendorReview.find({ vendorId: vendor._id })
    .populate('hostId', 'name')
    .sort({ createdAt: -1 })
    .limit(10);

  return res.status(200).json(
    new ApiResponse(200, { vendor, reviews }, 'Vendor organisation profile fetched')
  );
});

/**
 * Super Admin verifies or rejects a vendor organisation profile
 * PATCH /api/v1/vendors/:id/verify
 */
export const verifyVendor = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { verificationStatus } = req.body;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new ApiError(400, 'Invalid vendor ID format');
  }

  const vendor = await Vendor.findById(id);
  if (!vendor) {
    throw new ApiError(404, 'Vendor organisation not found');
  }

  vendor.verificationStatus = verificationStatus;
  vendor.verifiedBy = req.user._id;
  vendor.verifiedAt = verificationStatus === 'verified' ? new Date() : null;
  await vendor.save();

  if (vendor.userId) {
    const title =
      verificationStatus === 'verified'
        ? 'Organisation Verified!'
        : verificationStatus === 'rejected'
          ? 'Organisation Verification Rejected'
          : 'Verification Status Updated';

    await Notification.create({
      userId: vendor.userId,
      title,
      message:
        verificationStatus === 'verified'
          ? `Your organisation "${vendor.companyName || vendor.name}" is now verified on Gatherly.`
          : `Verification status for "${vendor.companyName || vendor.name}" was updated to ${verificationStatus}.`,
      type: 'vendor_verified',
    });

    emitToRoom(`user_${vendor.userId}`, 'notification', {
      title,
      vendorId: vendor._id,
      verificationStatus,
    });

    const vendorUser = await User.findById(vendor.userId).select('email name');
    if (vendorUser?.email) {
      const clientUrl = process.env.CLIENT_URL || 'http://localhost:5173';
      sendTenderUpdateEmail({
        to: vendorUser.email,
        recipientName: vendorUser.name || vendor.companyName || 'Partner',
        headline: title,
        message:
          verificationStatus === 'verified'
            ? `Congratulations! Your organisation "${vendor.companyName || vendor.name}" is now verified on Gatherly and ready to bid on B2B tenders.`
            : `Your organisation "${vendor.companyName || vendor.name}" verification status is now '${verificationStatus}'.`,
        actionUrl: `${clientUrl}/vendor/tenders`,
        actionLabel: 'Open Vendor Portal',
      }).catch((err) => console.warn('[Vendor] Verification email warning:', err.message));
    }
  }

  await recordAuditLog({
    userId: req.user._id,
    action: 'VENDOR_VERIFIED',
    entityType: 'Vendor',
    entityId: vendor._id,
  });

  return res.status(200).json(
    new ApiResponse(200, { vendor }, `Vendor verification status updated to '${verificationStatus}'`)
  );
});

/**
 * Authenticated vendor uploads a KYC document, capability deck, or portfolio image
 * POST /api/v1/vendors/me/media
 */
export const uploadVendorMedia = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'File upload is required. Attach a PDF or image using field "file".');
  }

  const vendor = await Vendor.findOne({ userId: req.user._id });
  if (!vendor) {
    throw new ApiError(404, 'Please create your vendor organisation profile before uploading media.');
  }

  const docType = String(req.body?.docType || 'kyc').toLowerCase();
  const title = req.body?.title?.trim() || req.file.originalname || 'Organisation Document';

  const result = await uploadBufferToCloudinary(req.file.buffer, {
    folder: 'gatherly/vendors',
    originalName: req.file.originalname,
    resourceType: 'auto',
  });

  if (docType === 'portfolio') {
    vendor.portfolioItems.push({
      title,
      eventType: req.body?.eventType?.trim() || '',
      city: req.body?.city?.trim() || vendor.serviceCities?.[0] || '',
      approxBudget: Number(req.body?.approxBudget) || 0,
      imageUrl: result.url,
    });
  } else {
    if (docType === 'deck') {
      vendor.websiteOrDeckUrl = result.url;
    }
    vendor.kycDocuments.push({
      title,
      url: result.url,
      publicId: result.publicId,
      mimeType: req.file.mimetype,
      uploadedAt: new Date(),
    });
  }

  await vendor.save();

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        url: result.url,
        publicId: result.publicId,
        storage: result.storage,
        docType,
        vendor,
      },
      'Vendor media uploaded successfully'
    )
  );
});

export default {
  getMyVendorProfile,
  upsertMyVendorProfile,
  uploadVendorMedia,
  getVendors,
  getVendorById,
  verifyVendor,
};
