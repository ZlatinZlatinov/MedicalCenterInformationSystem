require('./setup');
const { test, beforeEach, afterEach, mock } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { BlockBlobClient, ContainerClient } = require('@azure/storage-blob');
const Document = require('../src/models/Document');
const { createDocument, getDocumentBuffer, listDocumentsForUser, softDeleteDocument } = require('../src/services/documentsService');

const OWNER = { id: 'owner', role: 'user' };
const UPLOADER = { id: 'uploader', role: 'doctor' };
const ADMIN = { id: 'admin', role: 'admin' };
const FILE = { originalname: 'кръв & test.pdf', buffer: Buffer.from('content'), mimetype: 'application/pdf', size: 7 };

let stored, upload;

beforeEach(() => {
    stored = {
        documentId: 'doc-1', ownerId: 'owner', uploadedBy: 'uploader', documentPath: 'owner/doc-1-x.pdf', status: 'active',
        save: mock.fn(async () => {}), destroy: mock.fn(async () => {})
    };
    mock.method(Document, 'create', async (values) => values);
    mock.method(Document, 'findByPk', async () => stored);
    mock.method(Document, 'findAll', async () => ['documents']);
    upload = mock.method(BlockBlobClient.prototype, 'uploadData', async () => {});
    mock.method(BlockBlobClient.prototype, 'downloadToBuffer', async () => Buffer.from('content'));
    mock.method(ContainerClient.prototype, 'getBlockBlobClient');
});

afterEach(() => mock.restoreAll());

const blobName = () => ContainerClient.prototype.getBlockBlobClient.mock.calls[0].arguments[0];
const create = (actor, changes) => createDocument(actor, { file: FILE, documentType: 'lab_result', ...changes });

test('a patient uploads for themselves; the file goes to the storage and its data to the table', async () => {
    const document = await create(OWNER);
    const { documentId, ...values } = document;

    assert.match(documentId, /^[0-9a-f-]{36}$/);
    assert.deepEqual(values, {
        ownerId: 'owner', uploadedBy: 'owner', documentName: 'кръв & test.pdf', documentPath: `owner/${documentId}-_______test.pdf`,
        documentType: 'lab_result', mimeType: 'application/pdf', fileSize: 7, isEncrypted: false,
        checkSum: createHash('sha256').update('content').digest('hex'), status: 'active'
    });
    assert.equal(blobName(), document.documentPath);
    assert.deepEqual(upload.mock.calls[0].arguments, [FILE.buffer, { blobHTTPHeaders: { blobContentType: 'application/pdf' } }]);
});

test('a given name is kept, and a path in the file name cannot leave the folder of the owner', async () => {
    const { documentName, documentPath } = await create(OWNER, { documentName: 'Blood test', file: { ...FILE, originalname: '../../a.pdf' } });
    assert.equal(documentName, 'Blood test');
    assert.match(documentPath, /^owner\/[0-9a-f-]{36}-\.\._\.\._a\.pdf$/);
});

test('a patient may name themselves as the owner', async () => assert.equal((await create(OWNER, { ownerId: 'owner' })).ownerId, 'owner'));

for (const actor of [UPLOADER, ADMIN]) {
    test(`the role ${actor.role} uploads for a patient`, async () => {
        const { ownerId, uploadedBy } = await create(actor, { ownerId: 'owner' });
        assert.deepEqual([ownerId, uploadedBy], ['owner', actor.id]);
    });
}

for (const [actor, expected] of [[{ id: 'other', role: 'user' }, { status: 403 }], [{ id: 'n', role: 'nurse' }, { status: 403 }], [undefined, { statusCode: 401 }]]) {
    test(`uploading for a patient is refused for ${actor?.role}, and nothing is stored`, async () => {
        await assert.rejects(create(actor, { ownerId: 'owner' }), expected);
        assert.equal(upload.mock.callCount(), 0);
        assert.equal(Document.create.mock.callCount(), 0);
    });
}

test('a file that cannot be stored leaves no row', async () => {
    upload.mock.mockImplementation(async () => { throw new Error('storage down'); });
    await assert.rejects(create(OWNER), { message: 'storage down' });
    assert.equal(Document.create.mock.callCount(), 0);
});

for (const actor of [OWNER, UPLOADER, ADMIN]) {
    test(`${actor.id} downloads a document`, async () => {
        const { buffer, document } = await getDocumentBuffer('doc-1', actor);
        assert.equal(buffer.toString(), 'content');
        assert.equal(document, stored);
        assert.equal(blobName(), 'owner/doc-1-x.pdf');
    });

    test(`${actor.id} deletes a document; the row stays for the records`, async () => {
        await softDeleteDocument('doc-1', actor);
        assert.equal(stored.status, 'deleted');
        assert.equal(stored.save.mock.callCount(), 1);
        assert.equal(stored.destroy.mock.callCount(), 1);
        assert.equal(stored.destroy.mock.calls[0].arguments.length, 0);
    });
}

for (const [actor, expected] of [[{ id: 'stranger', role: 'user' }, { status: 403 }], [{ id: 'd2', role: 'doctor' }, { status: 403 }], [undefined, { statusCode: 401 }]]) {
    test(`a document is refused for ${actor?.id}`, async () => {
        await assert.rejects(getDocumentBuffer('doc-1', actor), expected);
        await assert.rejects(softDeleteDocument('doc-1', actor), expected);
        assert.equal(ContainerClient.prototype.getBlockBlobClient.mock.callCount(), 0);
        assert.equal(stored.status, 'active');
    });
}

test('a missing or deleted document is 404', async () => {
    stored = { ...stored, status: 'deleted' };
    await assert.rejects(getDocumentBuffer('doc-1', OWNER), { status: 404 });
    stored = null;
    await assert.rejects(getDocumentBuffer('doc-1', OWNER), { status: 404 });
    await assert.rejects(softDeleteDocument('doc-1', OWNER), { status: 404 });
});

test('a user lists their own active documents, an administrator all active ones', async () => {
    assert.deepEqual(await listDocumentsForUser(OWNER), ['documents']);
    await listDocumentsForUser(ADMIN);
    assert.deepEqual(Document.findAll.mock.calls.map((call) => call.arguments[0].where), [
        { ownerId: 'owner', status: 'active' }, { status: 'active' }
    ]);
});

test('a guest has no list of documents', async () => {
    await assert.rejects(listDocumentsForUser(undefined), { statusCode: 401 });
    assert.equal(Document.findAll.mock.callCount(), 0);
});

// In another process, because the module reads its settings once
function loadStorage(env) {
    const code = "const { BlobServiceClient } = require('@azure/storage-blob');"
        + "const get = BlobServiceClient.prototype.getContainerClient;"
        + "BlobServiceClient.prototype.getContainerClient = function (name) { console.log(name); return get.call(this, name); };"
        + "require('./src/services/blobStorageService');";
    const { status, stdout, stderr } = spawnSync(process.execPath, ['-e', code], {
        cwd: path.join(__dirname, '..'), encoding: 'utf8', env: { ...process.env, ...env }
    });
    return { status, stdout: stdout.trim(), stderr };
}

test('the storage has a default container and refuses to start without a connection', () => {
    assert.deepEqual([loadStorage({}).stdout, loadStorage({ AZURE_STORAGE_CONTAINER_NAME: '' }).stdout], ['test-documents', 'medical-documents']);
    const { status, stderr } = loadStorage({ AZURE_STORAGE_CONNECTION_STRING: '' });
    assert.equal(status, 1);
    assert.match(stderr, /AZURE_STORAGE_CONNECTION_STRING is not set/);
});

test('the rest of the app loads without a document storage', { todo: 'B8, todo 10.6' }, () => {
    const { status } = spawnSync(process.execPath, ['-e', "require('./src/config/routes')"], {
        cwd: path.join(__dirname, '..'), stdio: 'ignore', env: { ...process.env, AZURE_STORAGE_CONNECTION_STRING: '' }
    });
    assert.equal(status, 0);
});
