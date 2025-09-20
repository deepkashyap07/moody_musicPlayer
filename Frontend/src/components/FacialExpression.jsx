import React, { useEffect, useRef, useState } from "react";
import * as faceapi from "face-api.js";
import './Songs.css'

export default function FaceExpressionDetector({ onMoodDetected }) {
  const videoRef = useRef(null);
  const intervalRef = useRef(null);
  const [mainExpression, setMainExpression] = useState("Click Detect Mood 👇");
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Load models on mount, but don't start video
  useEffect(() => {
    let mounted = true
    const loadModels = async () => {
      try {
        await faceapi.nets.tinyFaceDetector.loadFromUri('/models')
        await faceapi.nets.faceExpressionNet.loadFromUri('/models')
        if (mounted) setModelsLoaded(true)
      } catch (err) {
        console.error('Model load error', err)
      }
    }
    loadModels()
    return () => { mounted = false }
  }, [])

  // Start webcam and return a promise that resolves when playing
  const startVideo = () => {
    return navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
      const v = videoRef.current
      if (!v) return
      v.srcObject = stream
      // try to play and resolve when playing
      return new Promise((resolve) => {
        const onPlay = () => {
          v.removeEventListener('playing', onPlay)
          resolve()
        }
        v.addEventListener('playing', onPlay)
        // some browsers need explicit play call
        const p = v.play()
        if (p && p.catch) p.catch(() => {})
        // fallback resolve after short delay
        setTimeout(resolve, 700)
      })
    })
  }

  const stopVideo = () => {
    const v = videoRef.current
    if (v && v.srcObject) {
      const tracks = v.srcObject.getTracks()
      tracks.forEach(t => t.stop())
      v.srcObject = null
    }
  }

  // single detection pass
  const detectOnce = async () => {
    if (!videoRef.current) return
    try {
      const detection = await faceapi
        .detectSingleFace(videoRef.current, new faceapi.TinyFaceDetectorOptions())
        .withFaceExpressions()

      if (detection && detection.expressions) {
        const bestExp = Object.entries(detection.expressions).reduce((prev, curr) => (curr[1] > prev[1] ? curr : prev))
        const mood = bestExp[0]
        setMainExpression(`${mood} (${(bestExp[1] * 100).toFixed(1)}%)`)
        // notify parent and close modal after a short delay
        if (onMoodDetected) onMoodDetected(mood)
        // stop detection and close
        setTimeout(() => {
          stopDetection()
          setModalOpen(false)
        }, 400)
      } else {
        setMainExpression('No face detected ❌')
      }
    } catch (err) {
      console.error('Detection error', err)
      setMainExpression('Detection error')
    }
  }

  // Start detection (starts video first if needed) and poll every second
  const startDetection = async () => {
    if (!modelsLoaded) {
      setMainExpression('Loading models...')
      // wait for models (best-effort)
      const wait = () => new Promise(r => setTimeout(r, 300))
      let retries = 10
      while (!modelsLoaded && retries--) await wait()
    }
    try {
      await startVideo()
      setDetecting(true)
      // run first detection immediately
      await detectOnce()
      // then poll
      intervalRef.current = setInterval(detectOnce, 1000)
    } catch (err) {
      console.error(err)
      setMainExpression('Camera access denied')
    }
  }

  const stopDetection = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
    stopVideo()
    setDetecting(false)
    setMainExpression('Click Detect Mood 👇')
  }

  const handleToggle = () => {
    if (detecting) stopDetection()
    else startDetection()
  }

  // open/close modal and start/stop detection accordingly
  useEffect(() => {
    let mounted = true
    if (modalOpen && mounted) {
      // start detection when modal opens
      startDetection()
    }
    if (!modalOpen) {
      // ensure detection stopped when modal closed
      stopDetection()
    }
    return () => { mounted = false }
  }, [modalOpen])

  // derive a cleaner mood label and confidence
  const parsed = (() => {
    if (!mainExpression) return { mood: '—', pct: null, raw: '' }
    const m = mainExpression.match(/^(\w+) \((\d+\.\d|\d+)%\)/)
    if (m) return { mood: m[1], pct: m[2], raw: mainExpression }
    return { mood: mainExpression, pct: null, raw: mainExpression }
  })()

  return (
    <div className="face-root">
      <div className="expression-card compact">
        <div className="expr-row">
          <div>
            <div className="expr-label">Mood</div>
            <div className="mood-display">{parsed.mood}</div>
          </div>
          <div className="expr-actions">
            <button className="primary-btn" onClick={() => setModalOpen(true)}>Detect Mood</button>
          </div>
        </div>
        {parsed.pct && <div className="expr-confidence">Confidence: {parsed.pct}%</div>}
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setModalOpen(false)}>✕</button>
            <div className="modal-body">
              <video ref={videoRef} autoPlay muted playsInline className="detector-video" />
            </div>
            <div className="modal-footer">{mainExpression}</div>
          </div>
        </div>
      )}
    </div>
  )
}
