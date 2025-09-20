import React from 'react'
import FaceExpressionDetector from './components/FacialExpression'
import MoodSongs from './components/Songs'
import './App.css'

const App = () => {
  const [detectedMood, setDetectedMood] = React.useState('all')

  return (
    <div className="app-root">
      <FaceExpressionDetector onMoodDetected={setDetectedMood} />
      <MoodSongs externalFilter={detectedMood} mood={detectedMood} />
    </div>
  )
}

export default App