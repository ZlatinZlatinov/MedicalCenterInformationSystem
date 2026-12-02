const { body, param } = require('express-validator');

const { uploadDocument, handleMulterError } = require('../config/fileStorage');
const { validate } = require('../middlewares/validate');
const documentService = require('../services/documentsService');
const { errorParser, getStatusCode } = require('../utils/errorParser');

const documentController = require('express').Router();

const DOCUMENT_TYPES = ['discharge_summary', 'lab_result', 'imaging_result', 'prescription', 'referral', 'other'];

documentController.post('/', uploadDocument.single('file'), handleMulterError,
    body('file').custom((value, { req }) => Boolean(req.file))
        .withMessage('No file uploaded'),
    body('documentType').isString().withMessage('documentType is required').bail()
        .isIn(DOCUMENT_TYPES)
        .withMessage(`Invalid document type. Must be one of: ${DOCUMENT_TYPES.join(', ')}`),
    body('documentName').optional({ values: 'falsy' }).isString().withMessage('Invalid document name').bail()
        .trim().isLength({ max: 255 })
        .withMessage('Document name should be up to 255 characters long'),
    body('ownerId').optional({ values: 'falsy' }).isString().withMessage('Invalid owner ID format').bail()
        .isUUID()
        .withMessage('Invalid owner ID format'),
    validate,
    async (req, res, next) => {
        try {
            const { documentType, ownerId, documentName } = req.body;

            const document = await documentService.createDocument(req.user, {
                file: req.file,
                ownerId,
                documentType,
                documentName
            });

            res.status(201).json({
                documentId: document.documentId,
                documentName: document.documentName,
                documentType: document.documentType,
                createdAt: document.createdAt,
            });
        } catch (err) {
            const message = errorParser(err);
            res.status(getStatusCode(err)).json({message});
        }
    });

documentController.get('/', async (req, res, next) => {
    try {
        const documents = await documentService.listDocumentsForUser(req.user);
        res.json(documents);
    } catch (err) {
        const message = errorParser(err);
        res.status(getStatusCode(err)).json({message});
    }
});

documentController.get('/:documentId/download',
    param('documentId').isUUID()
        .withMessage('Invalid document ID format'),
    validate,
    async (req, res, next) => {
        try {
            const { documentId } = req.params;
            const { buffer, document } = await documentService.getDocumentBuffer(documentId, req.user);

            // attachment() encodes names that are not plain ASCII (e.g. Cyrillic); a raw header would throw
            res.attachment(document.documentName);
            res.setHeader('Content-Type', document.mimeType);
            res.send(buffer);
        } catch (err) {
            const message = errorParser(err);
            res.status(getStatusCode(err)).json({message});
        }
    });

documentController.delete('/:documentId',
    param('documentId').isUUID()
        .withMessage('Invalid document ID format'),
    validate,
    async (req, res, next) => {
        try {
            const { documentId } = req.params;
            await documentService.softDeleteDocument(documentId, req.user);
            res.status(204).send();
        } catch (err) {
            const message = errorParser(err);
            res.status(getStatusCode(err)).json({message});
        }
    });

module.exports = { documentController };