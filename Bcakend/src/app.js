require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();
const songsRoutes = require('./routes/songs.routes');

app.use(cors());

app.use(express.json());

app.use('/api/songs', songsRoutes);




module.exports = app;
