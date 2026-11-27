import multer from 'multer';
import { AppError } from '@travel-suite/utils';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== 'application/pdf') {
      return cb(new AppError('The reservation must be a PDF file', 400));
    }
    cb(null, true);
  },
});

export const uploadReservationPdf = upload.single('file');
