import React, { useEffect, useState, useRef, useMemo } from 'react';
import './Songs.css';

const MoodSongs = ({ externalFilter = 'all', mood }) => {
  const [songs, setSongs] = useState([]);
  const [filter, setFilter] = useState(externalFilter || mood || 'all');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const audioRef = useRef(new Audio());
  const playAfterSelectRef = useRef(false);
  const wasPlayingRef = useRef(false);

  // Fetch songs from API based on mood (use query param `?mood=`)
  useEffect(() => {
    const fetchSongs = async () => {
      try {
        const q = (mood && mood !== 'all') ? mood : filter;
        const url = q && q !== 'all'
          ? `https://moody-musicplayer.onrender.com/api/songs?mood=${encodeURIComponent(q)}`
          : `https://moody-musicplayer.onrender.com/api/songs`;
        const response = await fetch(url);
        const data = await response.json();
        console.log('[Songs] Fetched songs:', data);
        const arr = Array.isArray(data) ? data : [];
        setSongs(arr);
        // reset selection to start of new list
        setCurrentIndex(0);
        // if audio was playing before fetch, request autoplay
        if (wasPlayingRef.current) playAfterSelectRef.current = true;
      } catch (error) {
        console.error('[Songs] Error fetching songs:', error);
      }
    };

    fetchSongs();
  }, [filter, mood]);

  const effectiveFilter = (mood && mood !== 'all') ? mood : filter;
  const visibleSongs = useMemo(() => {
    if (effectiveFilter === 'all') return songs;
    return songs.filter(s => (s.mood || '').toLowerCase() === effectiveFilter.toLowerCase());
  }, [songs, effectiveFilter]);

  // Attach audio event listeners once
  useEffect(() => {
    const a = audioRef.current;
    console.log('[Songs] Attaching audio event listeners');
    const onPlay = () => { console.log('[Songs] audio event: play'); setIsPlaying(true); };
    const onPause = () => { console.log('[Songs] audio event: pause'); setIsPlaying(false); };
    const onEnded = () => { console.log('[Songs] audio event: ended'); handleNext(); };
    const onError = (e) => console.error('[Songs] Audio error', e);
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('ended', onEnded);
    a.addEventListener('error', onError);
    return () => {
      console.log('[Songs] Removing audio event listeners');
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('ended', onEnded);
      a.removeEventListener('error', onError);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync audio src when current song changes
  useEffect(() => {
    if (!visibleSongs || visibleSongs.length === 0) return;
    if (currentIndex >= visibleSongs.length) {
      // index out of range after list changed; reset to 0 and wait for next effect
      console.warn('[Songs] currentIndex out of range, resetting to 0');
      setCurrentIndex(0);
      return;
    }
    const song = visibleSongs[currentIndex];
    if (!song) {
      console.warn('[Songs] no song at currentIndex', currentIndex);
      return;
    }
    const a = audioRef.current;
    const previousPlaying = !a.paused;
    wasPlayingRef.current = previousPlaying;
    const newSrc = song.fileUrl || song.url || song.songs || '';
    // If the src is unchanged, avoid reload unless autoplay was requested
    if (a.src === newSrc) {
      console.log('[Songs] src unchanged ->', newSrc, 'playAfterSelect:', playAfterSelectRef.current, 'previousPlaying:', previousPlaying);
      if (playAfterSelectRef.current || previousPlaying) {
        console.log('[Songs] attempting autoplay (src unchanged)');
        a.play().catch((err) => { console.warn('[Songs] autoplay blocked', err); });
        playAfterSelectRef.current = false;
      }
      return;
    }

    a.src = newSrc;
    console.log('[Songs] set src ->', a.src, 'index:', currentIndex, 'previousPlaying:', previousPlaying, 'playAfterSelect:', playAfterSelectRef.current)
    a.load();
    // If we requested autoplay after selecting, or it was playing before, start playback
    if (playAfterSelectRef.current || previousPlaying) {
      console.log('[Songs] attempting autoplay');
      a.play().catch((err) => { console.warn('[Songs] autoplay blocked', err); });
      playAfterSelectRef.current = false;
    }
  }, [currentIndex, filter, visibleSongs]);

  // Update progress
  useEffect(() => {
    const a = audioRef.current;
    const onTime = () => {
      if (a.duration) setProgress((a.currentTime / a.duration) * 100);
    };
    a.addEventListener('timeupdate', onTime);
    return () => {
      a.removeEventListener('timeupdate', onTime);
    };
  }, [currentIndex, filter]);

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a.src) {
      // if no src but we have songs, set to current and play
      if (visibleSongs.length > 0) {
        const song = visibleSongs[currentIndex];
        a.src = song.fileUrl || song.url || song.songs || '';
        a.load();
      } else return;
    }
    if (a.paused) {
      console.log('[Songs] togglePlay -> play (index)', currentIndex, 'src:', a.src);
      a.play().catch((err) => { console.warn('[Songs] play() failed', err); });
      setIsPlaying(true);
    } else {
      console.log('[Songs] togglePlay -> pause (index)', currentIndex);
      a.pause();
      setIsPlaying(false);
    }
  };

  const handleSelect = (index) => {
    console.log('[Songs] handleSelect ->', index);
    playAfterSelectRef.current = true;
    setCurrentIndex(index);
  };

  const handlePrev = () => {
    const newIndex = (currentIndex - 1 + visibleSongs.length) % visibleSongs.length;
    console.log('[Songs] handlePrev ->', newIndex);
    playAfterSelectRef.current = true;
    setCurrentIndex(newIndex);
  };

  const handleNext = () => {
    const newIndex = (currentIndex + 1) % Math.max(visibleSongs.length, 1);
    console.log('[Songs] handleNext ->', newIndex);
    playAfterSelectRef.current = true;
    setCurrentIndex(newIndex);
  };

  const seek = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const pct = x / rect.width;
    if (audioRef.current.duration) {
      audioRef.current.currentTime = pct * audioRef.current.duration;
      setProgress(pct * 100);
    }
  };

  const currentSong = (visibleSongs && visibleSongs.length > 0 && currentIndex < visibleSongs.length) ? visibleSongs[currentIndex] : null;

  // When visibleSongs changes (e.g., after mood detection), ensure currentIndex is valid
  useEffect(() => {
    const a = audioRef.current;
    if (visibleSongs.length === 0) {
      // stop and reset
      console.log('[Songs] visibleSongs empty — pausing and resetting');
      a.pause();
      a.currentTime = 0;
      setIsPlaying(false);
      setCurrentIndex(0);
      return;
    }
    // remember whether audio was playing so we can continue after filter changes
    const wasPlaying = !a.paused;
    wasPlayingRef.current = wasPlaying;
    console.log('[Songs] visibleSongs changed length', visibleSongs.length, 'wasPlaying', wasPlaying);
    if (currentIndex >= visibleSongs.length) {
      setCurrentIndex(0);
    }
    if (wasPlaying) {
      // request autoplay when src updates
      playAfterSelectRef.current = true;
    }
  }, [visibleSongs]);

  // Apply external mood filter when changed
  useEffect(() => {
    if (!externalFilter) return;
    const map = { happy: 'happy', sad: 'sad', neutral: 'neutral' };
    const f = map[externalFilter] || 'all';
    setFilter(f);
    setCurrentIndex(0);
  }, [externalFilter]);

  const formatTime = (t) => {
    if (!t || !isFinite(t)) return '0:00';
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className="songs-root">
      <header className="songs-header">
        <h1>Moody Music Player</h1>
        <p className="subtitle">Music that matches your mood — built with face-expression detection</p>
        <div className="filters">
          <button className={`filter-btn ${filter === 'all' ? 'active' : ''}`} onClick={() => { setFilter('all'); setCurrentIndex(0); }}>All</button>
          <button className={`filter-btn ${filter === 'happy' ? 'active' : ''}`} onClick={() => { setFilter('happy'); setCurrentIndex(0); }}>Happy</button>
          <button className={`filter-btn ${filter === 'neutral' ? 'active' : ''}`} onClick={() => { setFilter('neutral'); setCurrentIndex(0); }}>Neutral</button>
          <button className={`filter-btn ${filter === 'sad' ? 'active' : ''}`} onClick={() => { setFilter('sad'); setCurrentIndex(0); }}>Sad</button>
        </div>
      </header>

      <main className="songs-main">
        <ul className="song-list">
          {visibleSongs.map((s, idx) => (
            <li key={s._id} className={`song-card ${idx === currentIndex ? 'active' : ''}`} onClick={() => handleSelect(idx)}>
              <div className="song-meta">
                <div className="song-title">{s.title}</div>
                <div className="song-artist">{s.artist || s.artists}</div>
              </div>
              <div className="song-right">
                <span className={`mood-pill ${s.mood}`}>{s.mood}</span>
                <button
                  className="play-small"
                  onClick={(e) => {
                    e.stopPropagation();
                    console.log('[Songs] smallPlay clicked idx', idx, 'currentIndex', currentIndex);
                    // if clicking current track, toggle play/pause
                    if (idx === currentIndex) {
                      togglePlay();
                    } else {
                      // set the autoplay flag before changing index to avoid race
                      playAfterSelectRef.current = true;
                      setCurrentIndex(idx);
                    }
                  }}
                  aria-label="Play"
                >
                  {idx === currentIndex && !audioRef.current.paused ? '⏸' : '▶'}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </main>

      <footer className="player-bar">
        {currentSong ? (
          <>
            <div className="player-left">
              <div className="now-title">{currentSong.title}</div>
              <div className="now-artist">{currentSong.artist || currentSong.artists}</div>
            </div>

            <div className="player-center">
              <div className="controls">
                <button onClick={handlePrev} aria-label="Previous">⏮</button>
                <button onClick={togglePlay} className="play-toggle" aria-label="Play/Pause">{isPlaying ? '⏸' : '▶'}</button>
                <button onClick={handleNext} aria-label="Next">⏭</button>
              </div>
              <div className="progress-wrap" onClick={seek} role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${progress}%` }} />
                </div>
                <div className="time">
                  <span className="current">{formatTime(audioRef.current.currentTime)}</span>
                  <span className="duration">{formatTime(audioRef.current.duration)}</span>
                </div>
              </div>
            </div>

            <div className="player-right">
              <button className="queue-btn">Playlist</button>
            </div>
          </>
        ) : (
          <div className="no-track">No song selected</div>
        )}
      </footer>
    </div>
  );
};

export default MoodSongs;
