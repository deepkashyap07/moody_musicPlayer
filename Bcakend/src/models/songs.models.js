const mongoose = require('mongoose');

const songSchema = new mongoose.Schema({
    title: { type: String, required: true },
    artist: { type: String, required: true },
    album: { type: String },
    genre: { type: String },
    releaseDate: { type: Date },
    duration: { type: Number }, // duration in seconds
    fileUrl: { type: String, required: true },
    mood:{
        type: String, enum: ['happy', 'sad',"neutral", 'energetic', 'calm', 'romantic', 'angry', 'nostalgic', 'motivational', 'chill', 'uplifting'],
        required: true }
}, { timestamps: true });   

const Song = mongoose.model('Song', songSchema);

module.exports = Song;
