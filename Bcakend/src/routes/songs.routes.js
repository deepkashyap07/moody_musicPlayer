const router = require('express').Router();
const uploads = require('../config/multer.config');

const { uploadSong, getSongsByMood } = require('../controllers/songs.controllers');

router.post('/upload', uploads.single('song'), uploadSong);
// New: accept query param ?mood=happy or no param to return all
router.get('/', getSongsByMood);
// Backwards-compatible route
router.get('/mood/:mood', getSongsByMood);

module.exports = router;