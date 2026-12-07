const path = require('path');
const fs = require('fs');
const { GetObjectCommand } = require('@aws-sdk/client-s3');
const upload = require('../middleware/upload');

exports.getMediaFromS3 = async (req, res) => {
    try {
        if (req.method !== 'GET' && req.method !== 'HEAD') {
            return res.status(405).json({ status: false, message: 'Method not allowed' });
        }

        const rawPath = (req.path || '').replace(/^\/+/, '');
        if (!rawPath || rawPath.includes('..')) {
            return res.status(400).json({ status: false, message: 'Invalid media key' });
        }

        const key = decodeURIComponent(rawPath);

        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');

        try {
            const command = new GetObjectCommand({
                Bucket: process.env.AWS_S3_BUCKET,
                Key: key,
            });
            const s3Res = await upload.s3.send(command);
            res.setHeader('Cache-Control', 'public, max-age=86400');
            if (s3Res.ContentType) {
                res.setHeader('Content-Type', s3Res.ContentType);
            }
            if (s3Res.ContentLength != null) {
                res.setHeader('Content-Length', String(s3Res.ContentLength));
            }
            if (req.method === 'HEAD') {
                return res.status(200).end();
            }
            if (s3Res.Body && typeof s3Res.Body.pipe === 'function') {
                return s3Res.Body.pipe(res);
            }
            const bytes = await s3Res.Body.transformToByteArray();
            return res.send(Buffer.from(bytes));
        } catch (s3Err) {
            // Fallback to local uploads folder if running locally without S3 match
            const uploadsRoot = path.resolve(__dirname, '..', 'uploads');
            const stripped = key.replace(/^uploads\//, '');
            const localCandidate = path.resolve(uploadsRoot, stripped);
            if (localCandidate.startsWith(uploadsRoot) && fs.existsSync(localCandidate)) {
                res.setHeader('Cache-Control', 'public, max-age=86400');
                return res.sendFile(localCandidate);
            }
            const errCode = s3Err?.Code || s3Err?.name || '';
            console.error('[MEDIA FETCH ERROR]:', key, errCode, s3Err.message);
            if (['InvalidAccessKeyId', 'SignatureDoesNotMatch', 'CredentialsProviderError', 'AccessDenied'].includes(errCode)) {
                return res.status(502).json({ status: false, message: 'S3 credentials or bucket access error', code: errCode });
            }
            return res.status(404).json({ status: false, message: 'Media not found' });
        }
    } catch (error) {
        console.error('[MEDIA ERROR]:', error.message);
        return res.status(500).json({ status: false, message: 'Failed to load media' });
    }
};

exports.uploadImageToServer = (req, res) => {
    upload.single('photoimg')(req, res, async (err) => {
        if (err) {
            console.error('[UPLOAD ERROR]:', err);
            return res.status(500).json({
                status: false,
                message: err.message || 'Image upload failed',
                error: err.name || 'UploadError',
                code: err.Code || err.code || 'S3_ERROR'
            });
        }

        try {
            if (!req.file) {
                console.log('No file received');
                return res.status(400).json({
                    status: false,
                    message: 'No file uploaded'
                });
            }

            const fileUrl = req.file.location || `${req.protocol}://${req.get('host')}/uploads/${req.file.filename}`;
            const fileKey = req.file.key || `uploads/${req.file.filename}`;

            console.log('File successfully uploaded:', fileUrl);

            return res.status(200).json({
                status: true,
                message: 'Image uploaded successfully',
                url: fileUrl,
                fileName: fileKey,
                originalName: req.file.originalname
            });
        } catch (error) {
            console.error('Error in uploadImageToServer post-processing:', error);
            return res.status(500).json({
                status: false,
                message: 'Internal Server Error',
                error: error.message
            });
        }
    });
};
