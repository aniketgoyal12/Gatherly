import multer from 'multer';
import ApiError from '../utils/apiError.js';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  ...ALLOWED_IMAGE_MIME_TYPES,
  'application/pdf',
]);

const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

const storage = multer.memoryStorage();

const createUploader = ({ allowedTypes, maxBytes, errorMessage }) =>
  multer({
    storage,
    fileFilter: (req, file, cb) => {
      if (!allowedTypes.has(file.mimetype)) {
        return cb(new ApiError(400, errorMessage));
      }
      return cb(null, true);
    },
    limits: {
      fileSize: maxBytes,
      files: 1,
    },
  });

const imageUploader = createUploader({
  allowedTypes: ALLOWED_IMAGE_MIME_TYPES,
  maxBytes: MAX_IMAGE_SIZE_BYTES,
  errorMessage: 'Unsupported file format. Only JPEG, PNG, WEBP, and GIF images are allowed.',
});

const documentUploader = createUploader({
  allowedTypes: ALLOWED_DOCUMENT_MIME_TYPES,
  maxBytes: MAX_DOCUMENT_SIZE_BYTES,
  errorMessage: 'Unsupported file format. Only PDF, JPEG, PNG, WEBP, and GIF files are allowed.',
});

const wrapSingleUpload = (uploaderInstance, fieldName, maxSizeLabel) => {
  return (req, res, next) => {
    uploaderInstance.single(fieldName)(req, res, (err) => {
      if (!err) return next();

      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(
            new ApiError(400, `File too large. Maximum allowed size is ${maxSizeLabel}.`)
          );
        }
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(
            new ApiError(400, `Unexpected file field. Please upload using field name '${fieldName}'.`)
          );
        }
        return next(new ApiError(400, `Upload error: ${err.message}`));
      }

      return next(err);
    });
  };
};

/**
 * Middleware factory for single image upload with clean ApiError handling.
 * Example: router.patch('/:id/banner', protect, uploadSingleImage('banner'), uploadEventBanner);
 */
export const uploadSingleImage = (fieldName = 'banner') =>
  wrapSingleUpload(imageUploader, fieldName, '5MB');

/**
 * Middleware factory for B2B KYC / proposal / proof uploads (images + PDF up to 10MB).
 */
export const uploadDocumentOrImage = (fieldName = 'file') =>
  wrapSingleUpload(documentUploader, fieldName, '10MB');

export default {
  uploadSingleImage,
  uploadDocumentOrImage,
};
