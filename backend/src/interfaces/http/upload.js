// INTERFACES: multipart-завантаження в памʼять (тип файлу перевіряється за вмістом у use-case).
const multer = require('multer');

const photos = multer({ storage: multer.memoryStorage(), limits: { files: 10, fileSize: 5 * 1024 * 1024 } }).array('photos', 10);
const document = multer({ storage: multer.memoryStorage(), limits: { files: 1, fileSize: 10 * 1024 * 1024 } }).single('file');

module.exports = { uploadPhotos: photos, uploadDocument: document };
