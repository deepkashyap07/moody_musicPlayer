const Song = require('../models/songs.models');
const fs = require('fs');
const imagekit = require('../config/imagekit.config');

// Upload a new song
const uploadSong = async (req, res) => {
    try {
        const { title, artist, album, genre, releaseDate, duration, mood } = req.body;
        // const fileUrl = req.file.path; // Assuming multer is used for file uploads  
        // Upload to ImageKit
        const imagekitResponse = await imagekit.upload({
            file: req.file.buffer, // the file buffer
            fileName: req.file.originalname, // the file name
            folder: '/songs', // optional folder in ImageKit  
            useUniqueFileName: false // to keep original file name    
        });
        // console.log('ImageKit upload response:', imagekitResponse);
        // Save song details to the database   
        const fileUrl = imagekitResponse.url; // Use the URL from ImageKit response     

        const newSong = new Song({ title, artist, album, genre, releaseDate, duration, fileUrl, mood });
        await newSong.save();
        res.status(201).json({ message: 'Song uploaded successfully', song: newSong });
    } catch (error) {
        res.status(500).json({ message: 'Error uploading song', error });
    }
};

// Get songs by mood
const getSongsByMood = async (req, res) => {
    try {
        // accept mood from either query (?mood=happy) or route param /mood/:mood
        const mood = req.query.mood || req.params.mood;
        const filter = mood ? { mood } : {};
        const songs = await Song.find(filter);
        res.status(200).json(songs);
    } catch (error) {
        res.status(500).json({ message: 'Error fetching songs', error });
    }
};

module.exports = { uploadSong, getSongsByMood };