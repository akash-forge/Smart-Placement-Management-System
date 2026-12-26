import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { verifyToken } from '../middleware/auth';

const router = express.Router();
const dir = path.join(__dirname, '../../public/uploads');
fs.mkdirSync(dir, { recursive: true });
const EXT: Record<string, string> = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const upload = multer({
  // The stored name is generated here, never taken from the uploaded file name.
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, dir),
    filename: (req: any, file, cb) => cb(null, `avatar-u${req.user.id}-${crypto.randomBytes(8).toString('hex')}${EXT[file.mimetype] || '.img'}`),
  }),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => (EXT[file.mimetype] ? cb(null, true) : cb(new Error('ONLY_IMAGES'))),
});

// The mimetype comes from the client, so also check the file's real signature.
const looksLikeImage = (b: Buffer) =>
  (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) ||
  b.subarray(0, 4).toString('hex') === '89504e47' ||
  (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP');

router.post('/', verifyToken, (req: any, res: any) => {
  upload.single('avatar')(req, res, (err: any) => {
    if (err) {
      const message = err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE' ? 'Photo must be 2 MB or smaller.'
        : err.message === 'ONLY_IMAGES' ? 'Only JPG, PNG or WebP images are allowed.' : 'Upload failed.';
      return res.status(400).json({ message });
    }
    if (!req.file) return res.status(400).json({ message: 'No file uploaded.' });
    const head = Buffer.alloc(12);
    const fd = fs.openSync(req.file.path, 'r');
    fs.readSync(fd, head, 0, 12, 0);
    fs.closeSync(fd);
    if (!looksLikeImage(head)) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({ message: 'That file is not a valid image.' });
    }
    // Built from the request (not hard-coded localhost) so it keeps working after deployment.
    const base = process.env.PUBLIC_API_URL || `${req.protocol}://${req.get('host')}`;
    res.status(200).json({ avatarUrl: `${base}/uploads/${req.file.filename}` });
  });
});

export default router;
