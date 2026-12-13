  
 import React, { useState, useEffect, useRef, useCallback } from 'react'
 import {
   LineChart,
   Line,
   XAxis,
   YAxis,
   CartesianGrid,
   Tooltip,
   ResponsiveContainer
 } from 'recharts'
 import './App.css'
 
 const API_URL = 'http://127.0.0.1:8001'
 const HISTORY_LIMIT = 20
 
 const riskOrder = {
   LOW: 1,
   MODERATE: 2,
   HIGH: 3,
   CRITICAL: 4
 }
 
 const riskColor = {
   LOW: '#22c55e',
   MODERATE: '#eab308',
   HIGH: '#f97316',
   CRITICAL: '#ef4444'
 }
 
 function App() {
   const [waterLevel, setWaterLevel] = useState(1.2)
   const [rainfall, setRainfall] = useState(2)
   const [waterChange, setWaterChange] = useState(0)
   const [waterRate, setWaterRate] = useState(0)
   const [simulatedHours, setSimulatedHours] = useState(0)
   const [totalSimulatedHours, setTotalSimulatedHours] = useState(0)
 
   const [scenario, setScenario] = useState('normal')
   const [scenarioName, setScenarioName] = useState('Normal Conditions')
   const [dataSource, setDataSource] = useState('SIMULATED')
   const [monitoringMode, setMonitoringMode] = useState('SIMULATED')
 
   const [readings, setReadings] = useState([])
   const [isConnected, setIsConnected] = useState(false)
   const [lastUpdated, setLastUpdated] = useState('--')
   const [message, setMessage] = useState('Connecting to backend...')
 
   const [manualWater, setManualWater] = useState('1.2')
   const [manualRain, setManualRain] = useState('2')
   const [manualLoading, setManualLoading] = useState(false)
 
   const [soundEnabled, setSoundEnabled] = useState(false)
   const [isMuted, setIsMuted] = useState(false)
   const [activeAlarm, setActiveAlarm] = useState(null)
   const [notificationEnabled, setNotificationEnabled] = useState(false)
 
   const audioContextRef = useRef(null)
   const sirenNodesRef = useRef([])
   const activeAlarmRef = useRef(null)
   const alarmModeRef = useRef(null)
   const previousRiskRef = useRef('LOW')
   const acknowledgedRiskRef = useRef(null)
 
   // Determine current flood risk
   let riskLevel = 'LOW'
 
   if (waterLevel >= 4 || rainfall >= 100) {
     riskLevel = 'CRITICAL'
   } else if (waterLevel >= 3 || rainfall >= 70) {
     riskLevel = 'HIGH'
   } else if (waterLevel >= 2 || rainfall >= 40) {
     riskLevel = 'MODERATE'
   }
 
   const waterTrend =
     waterChange > 0.001 ? 'RISING' :
     waterChange < -0.001 ? 'FALLING' : 'STABLE'
 
   // Apply incoming sensor data consistently
   const applyReading = useCallback((data, source) => {
     if (data.water_level !== undefined) {
       setWaterLevel(Number(data.water_level))
     }
 
     if (data.rainfall !== undefined) {
       setRainfall(Number(data.rainfall))
     }
 
     setWaterChange(Number(data.water_change ?? 0))
     setWaterRate(Number(data.water_rate_per_hour ?? 0))
     setSimulatedHours(Number(data.simulated_hours ?? 0))
 
     if (source === 'SIMULATED') {
       setTotalSimulatedHours(previous =>
         previous + Number(data.simulated_hours ?? 0)
       )
     }
 
     setDataSource(source)
     setLastUpdated(new Date().toLocaleTimeString())
     setIsConnected(true)
   }, [])
 
   // Stop alarm
   const stopAlarm = useCallback(() => {
     sirenNodesRef.current.forEach(node => {
       try {
         node.stop()
       } catch (error) {
         // Already stopped
       }
     })
 
     sirenNodesRef.current = []
     activeAlarmRef.current = null
     alarmModeRef.current = null
     setActiveAlarm(null)
   }, [])
 
   // Continuous siren
   const startAlarm = useCallback((severity, force = false) => {
     if ((!soundEnabled || isMuted) && !force) return
 
     const alarmType = force ? `TEST_${severity}` : severity
 
     if (activeAlarmRef.current === alarmType) return
 
     if (!force && alarmModeRef.current === 'TEST') return
 
     sirenNodesRef.current.forEach(node => {
       try {
         node.stop()
       } catch (error) {
         // Already stopped
       }
     })
 
     sirenNodesRef.current = []
 
     try {
       const AudioContextClass =
         window.AudioContext || window.webkitAudioContext
 
       if (!AudioContextClass) {
         alert('Your browser does not support audio.')
         return
       }
 
       if (!audioContextRef.current) {
         audioContextRef.current = new AudioContextClass()
       }
 
       const context = audioContextRef.current
 
       if (context.state === 'suspended') {
         context.resume()
       }
 
       const oscillator = context.createOscillator()
       const lfo = context.createOscillator()
       const modulation = context.createGain()
       const volume = context.createGain()
 
       const baseFrequency = severity === 'CRITICAL' ? 850 : 650
       const sirenSpeed = severity === 'CRITICAL' ? 2 : 1
 
       oscillator.type = 'sawtooth'
       oscillator.frequency.value = baseFrequency
 
       lfo.type = 'sine'
       lfo.frequency.value = sirenSpeed
 
       modulation.gain.value =
         severity === 'CRITICAL' ? 450 : 300
 
       lfo.connect(modulation)
       modulation.connect(oscillator.frequency)
 
       volume.gain.setValueAtTime(0.001, context.currentTime)
       volume.gain.linearRampToValueAtTime(
         0.10,
         context.currentTime + 0.15
       )
 
       oscillator.connect(volume)
       volume.connect(context.destination)
 
       oscillator.start()
       lfo.start()
 
       sirenNodesRef.current = [oscillator, lfo]
 
       activeAlarmRef.current = alarmType
       alarmModeRef.current = force ? 'TEST' : 'AUTO'
 
       setActiveAlarm(alarmType)
 
     } catch (error) {
       console.error('Siren error:', error)
       alert('Unable to play siren. Check browser sound settings.')
     }
   }, [soundEnabled, isMuted])
 
   // Enable sound
   const enableSound = async () => {
     try {
       const AudioContextClass =
         window.AudioContext || window.webkitAudioContext
 
       if (!AudioContextClass) {
         alert('Your browser does not support audio.')
         return
       }
 
       if (!audioContextRef.current) {
         audioContextRef.current = new AudioContextClass()
       }
 
       const context = audioContextRef.current
 
       if (context.state === 'suspended') {
         await context.resume()
       }
 
       setSoundEnabled(true)
       setIsMuted(false)
 
       const oscillator = context.createOscillator()
       const gain = context.createGain()
 
       oscillator.frequency.value = 600
       gain.gain.value = 0.08
 
       oscillator.connect(gain)
       gain.connect(context.destination)
 
       oscillator.start()
       oscillator.stop(context.currentTime + 0.15)
 
     } catch (error) {
       console.error(error)
       alert('Could not enable sound.')
     }
   }
 
   // Mute / unmute
   const toggleMute = () => {
     if (!isMuted) {
       stopAlarm()
       setIsMuted(true)
     } else {
       setIsMuted(false)
     }
   }
 
   // Stop and acknowledge alarm
   const handleStopAlarm = () => {
     if (alarmModeRef.current === 'AUTO') {
       acknowledgedRiskRef.current = riskLevel
     }
 
     stopAlarm()
   }
 
   const testHighSound = () => {
     if (!soundEnabled || isMuted) {
       alert('Please enable sound alerts first.')
       return
     }
 
     startAlarm('HIGH', true)
   }
 
   const testCriticalSound = () => {
     if (!soundEnabled || isMuted) {
       alert('Please enable sound alerts first.')
       return
     }
 
     startAlarm('CRITICAL', true)
   }
 
   // Fetch simulated sensor data
   const getSensorData = useCallback(async () => {
     if (monitoringMode !== 'SIMULATED') return
 
     try {
       const response = await fetch(`${API_URL}/simulate`)
 
       if (!response.ok) {
         throw new Error('Backend error')
       }
 
       const data = await response.json()
 
       applyReading(data, 'SIMULATED')
 
       setScenario(data.scenario ?? 'normal')
       setScenarioName(data.scenario_name ?? 'Normal Conditions')
       setMessage('FloodShield backend connected successfully.')
 
     } catch (error) {
       setIsConnected(false)
       setMessage('Backend not connected. Please start the backend server.')
       console.error('Sensor error:', error)
     }
   }, [monitoringMode, applyReading])
 
   // Load only the latest 20 readings
   const getReadings = async () => {
     try {
       const response = await fetch(
         `${API_URL}/readings?limit=${HISTORY_LIMIT}`
       )
 
       if (!response.ok) {
         throw new Error('Could not load readings')
       }
 
       const data = await response.json()
 
       const history = Array.isArray(data)
         ? data
         : data.readings ?? []
 
       setReadings(history.slice(0, HISTORY_LIMIT))
 
       setMessage(`Loaded ${Math.min(history.length, HISTORY_LIMIT)} latest readings.`)
 
     } catch (error) {
       alert('Unable to load sensor history.')
       console.error(error)
     }
   }
 
   // Switch to manual monitoring
   const switchToManual = () => {
     setMonitoringMode('MANUAL')
     setMessage('Manual monitoring mode selected. Enter sensor values below.')
   }
 
   // Switch back to simulation
   const switchToSimulation = () => {
     setMonitoringMode('SIMULATED')
     setMessage('Simulation mode activated.')
   }
 
   // Submit manual sensor readings
   const submitManualReading = async (event) => {
     event.preventDefault()
 
     const water = Number(manualWater)
     const rain = Number(manualRain)
 
     if (
       manualWater.trim() === '' ||
       manualRain.trim() === '' ||
       !Number.isFinite(water) ||
       !Number.isFinite(rain) ||
       water < 0 ||
       water > 10 ||
       rain < 0 ||
       rain > 500
     ) {
       alert('Enter valid values: water level 0–10 metres and rainfall 0–500 mm/hour.')
       return
     }
 
     setManualLoading(true)
 
     try {
       const response = await fetch(`${API_URL}/analyze`, {
         method: 'POST',
         headers: {
           'Content-Type': 'application/json'
         },
         body: JSON.stringify({
           water_level: water,
           rainfall: rain
         })
       })
 
       const data = await response.json()
 
       if (!response.ok) {
         throw new Error(data.detail || data.message || 'Manual analysis failed.')
       }
 
       setMonitoringMode('MANUAL')
 
       applyReading({
         ...data,
         water_level: data.water_level ?? water,
         rainfall: data.rainfall ?? rain
       }, 'MANUAL')
 
       setMessage('Manual sensor reading analysed and submitted successfully.')
 
       await getReadings()
 
     } catch (error) {
       console.error('Manual reading error:', error)
       alert(error.message || 'Unable to submit manual reading.')
     } finally {
       setManualLoading(false)
     }
   }
 
   // Change simulation scenario
   const changeScenario = async (event) => {
     const selectedScenario = event.target.value
 
     try {
       const response = await fetch(
         `${API_URL}/scenario/${selectedScenario}`,
         { method: 'POST' }
       )
 
       if (!response.ok) {
         throw new Error('Scenario change failed')
       }
 
       const data = await response.json()
 
       setScenario(selectedScenario)
       setScenarioName(data.scenario_name ?? selectedScenario)
 
       setMonitoringMode('SIMULATED')
 
       await getSensorData()
 
     } catch (error) {
       alert('Unable to change scenario.')
       console.error(error)
     }
   }
 
   // Browser notifications
   const enableNotifications = async () => {
     if (!('Notification' in window)) {
       alert('Your browser does not support notifications.')
       return
     }
 
     const permission = await Notification.requestPermission()
 
     if (permission === 'granted') {
       setNotificationEnabled(true)
       alert('FloodShield notifications enabled!')
     } else {
       alert('Notification permission was not granted.')
     }
   }
 
   // Start simulation polling only in simulated mode
   useEffect(() => {
     if (monitoringMode !== 'SIMULATED') return
 
     getSensorData()
 
     const interval = setInterval(getSensorData, 5000)
 
     return () => clearInterval(interval)
   }, [getSensorData, monitoringMode])
 
   // Automatic risk monitoring and alarm management
   useEffect(() => {
     const previousRisk = previousRiskRef.current
 
     const isDangerous =
       riskLevel === 'HIGH' || riskLevel === 'CRITICAL'
 
     if (!isDangerous) {
       acknowledgedRiskRef.current = null
 
       if (alarmModeRef.current === 'AUTO') {
         stopAlarm()
       }
     } else {
       if (
         acknowledgedRiskRef.current &&
         riskOrder[riskLevel] <
           riskOrder[acknowledgedRiskRef.current]
       ) {
         acknowledgedRiskRef.current = riskLevel
       }
 
       const acknowledgedRisk = acknowledgedRiskRef.current
 
       const newEscalation =
         !acknowledgedRisk ||
         riskOrder[riskLevel] > riskOrder[acknowledgedRisk]
 
       if (
         soundEnabled &&
         !isMuted &&
         alarmModeRef.current !== 'TEST' &&
         newEscalation
       ) {
         if (
           activeAlarmRef.current !== riskLevel ||
           alarmModeRef.current !== 'AUTO'
         ) {
           startAlarm(riskLevel)
         }
       }
 
       if (
         riskOrder[riskLevel] > riskOrder[previousRisk] &&
         notificationEnabled &&
         'Notification' in window &&
         Notification.permission === 'granted'
       ) {
         new Notification(`FloodShield ${riskLevel} Alert`, {
           body: `Water level: ${waterLevel} m. Rainfall: ${rainfall} mm/hour.`
         })
       }
     }
 
     previousRiskRef.current = riskLevel
 
   }, [
     riskLevel,
     waterLevel,
     rainfall,
     soundEnabled,
     isMuted,
     notificationEnabled,
     startAlarm,
     stopAlarm
   ])
 
   // Clean up audio
   useEffect(() => {
     return () => {
       sirenNodesRef.current.forEach(node => {
         try {
           node.stop()
         } catch (error) {
           // Already stopped
         }
       })
 
       if (audioContextRef.current) {
         audioContextRef.current.close()
       }
     }
   }, [])
 
   // Prepare chart data
   const chartData = [...readings]
     .reverse()
     .map((reading, index) => ({
       name: index + 1,
       water: Number(reading.water_level),
       rain: Number(reading.rainfall)
     }))
 
   return (
     <div className="dashboard">
 
       <header className="dashboard-header">
         <div>
           <h1>FLOODSHIELD</h1>
           <p>Smart Flood Monitoring & Early Warning System</p>
         </div>
 
         <div className="connection-status">
           <span className={isConnected ? 'online-dot' : 'offline-dot'} />
           {isConnected ? 'Backend Connected' : 'Backend Disconnected'}
         </div>
       </header>
 
       <div className="notice">
         <strong>Prototype notice:</strong> This dashboard uses simulated
         and manually entered readings. It is not connected to physical
         sensors. Risk thresholds are illustrative and not validated
         emergency warning levels.
       </div>
 
       <p className="connection-message">{message}</p>
 
       {/* MONITORING MODE */}
 
       <section className="control-section">
         <div>
           <label>Monitoring Mode</label>
 
           <div className="alarm-buttons">
             <button
               onClick={switchToSimulation}
               disabled={monitoringMode === 'SIMULATED'}
             >
               Simulation Mode
             </button>
 
             <button
               onClick={switchToManual}
               disabled={monitoringMode === 'MANUAL'}
             >
               Manual Mode
             </button>
           </div>
 
           <p>Current mode: {monitoringMode}</p>
         </div>
 
         <div>
           <label>Data Source</label>
           <p className="source-label">{dataSource}</p>
           <p>Hardware integration ready architecture</p>
         </div>
 
         <div>
           <label>Last Updated</label>
           <p>{lastUpdated}</p>
         </div>
       </section>
 
       {/* MANUAL SENSOR INPUT */}
 
       <section className="simulation-section">
         <h2>Manual Sensor Input</h2>
 
         <p>
           Enter water level and rainfall to analyse a sensor reading.
         </p>
 
         <form onSubmit={submitManualReading}>
 
           <div className="sensor-grid">
 
             <div className="sensor-card">
               <label htmlFor="manualWater">
                 Water Level (metres)
               </label>
 
               <input
                 id="manualWater"
                 type="number"
                 min="0"
                 max="10"
                 step="0.001"
                 value={manualWater}
                 onChange={event => setManualWater(event.target.value)}
                 required
               />
             </div>
 
             <div className="sensor-card">
               <label htmlFor="manualRain">
                 Rainfall (mm/hour)
               </label>
 
               <input
                 id="manualRain"
                 type="number"
                 min="0"
                 max="500"
                 step="0.01"
                 value={manualRain}
                 onChange={event => setManualRain(event.target.value)}
                 required
               />
             </div>
 
           </div>
 
           <button type="submit" disabled={manualLoading}>
             {manualLoading ? 'Analysing...' : 'Analyse Manual Reading'}
           </button>
 
         </form>
 
         <p>
           Valid ranges: Water level 0–10 m | Rainfall 0–500 mm/hour.
         </p>
       </section>
 
       {/* SIMULATION SCENARIO */}
 
       <section className="control-section">
         <div>
           <label htmlFor="scenario">Simulation Scenario</label>
 
           <select
             id="scenario"
             value={scenario}
             onChange={changeScenario}
             disabled={monitoringMode !== 'SIMULATED'}
           >
             <option value="normal">Normal Conditions</option>
             <option value="continuous_rain">Continuous Rainfall</option>
             <option value="heavy_rain">Heavy Rainfall</option>
             <option value="rapid_rise">Rapidly Rising Water</option>
             <option value="severe_flood">Severe Flood Conditions</option>
             <option value="receding_water">Receding Water</option>
           </select>
 
           <p>Current scenario: {scenarioName}</p>
         </div>
       </section>
 
       {/* CURRENT RISK */}
 
       <section
         className="risk-banner"
         style={{ borderColor: riskColor[riskLevel] }}
       >
         <h2>Current Flood Risk</h2>
 
         <h1 style={{ color: riskColor[riskLevel] }}>
           {riskLevel}
         </h1>
 
         <p>Risk assessment based on current sensor parameters.</p>
       </section>
 
       {/* SENSOR DASHBOARD */}
 
       <section className="sensor-grid">
 
         <div className="sensor-card">
           <h3>Water Level</h3>
           <p className="sensor-value">
             {waterLevel.toFixed(3)} <span>metres</span>
           </p>
           <p>Current water level</p>
         </div>
 
         <div className="sensor-card">
           <h3>Rainfall</h3>
           <p className="sensor-value">
             {rainfall.toFixed(2)} <span>mm/hour</span>
           </p>
           <p>Current rainfall</p>
         </div>
 
         <div className="sensor-card">
           <h3>Water Trend</h3>
           <p className="sensor-value">{waterTrend}</p>
           <p>Change: {waterChange.toFixed(3)} m</p>
         </div>
 
         <div className="sensor-card">
           <h3>Water Rate</h3>
           <p className="sensor-value">{waterRate.toFixed(4)}</p>
           <p>Metres per simulated hour</p>
         </div>
 
       </section>
 
       {/* SIMULATION TIMELINE */}
 
       <section className="simulation-section">
         <h2>Simulation Timeline</h2>
 
         <p>Simulation speed: 1 real minute = 1 simulated hour</p>
 
         <h3>{totalSimulatedHours.toFixed(2)} simulated hours elapsed</h3>
 
         <p>Latest interval: {simulatedHours.toFixed(3)} simulated hours</p>
       </section>
 
       {/* ALARM CONTROLS */}
 
       <section className="alarm-section">
         <h2>Sound & Alert Controls</h2>
 
         <div className="alarm-buttons">
 
           <button onClick={enableSound}>
             Enable Sound
           </button>
 
           <button onClick={toggleMute}>
             {isMuted ? 'Unmute Sound' : 'Mute Sound'}
           </button>
 
           <button onClick={testHighSound}>
             Test HIGH Siren
           </button>
 
           <button onClick={testCriticalSound}>
             Test CRITICAL Siren
           </button>
 
           <button onClick={handleStopAlarm}>
             Stop Alarm
           </button>
 
           <button onClick={enableNotifications}>
             Enable Notifications
           </button>
 
         </div>
 
         <p>
           Sound: {soundEnabled
             ? (isMuted ? 'Muted' : 'Enabled')
             : 'Disabled'}
         </p>
 
         <p>Active Alarm: {activeAlarm || 'None'}</p>
       </section>
 
       {/* WATER LEVEL GRAPH */}
 
       <section className="chart-section">
         <h2>Water Level History</h2>
 
         <button onClick={getReadings}>
           Load Latest 20 Readings
         </button>
 
         <div className="chart-container">
 
           {chartData.length > 0 ? (
             <ResponsiveContainer width="100%" height={300}>
               <LineChart data={chartData}>
                 <CartesianGrid strokeDasharray="3 3" />
                 <XAxis dataKey="name" />
                 <YAxis />
                 <Tooltip />
 
                 <Line
                   type="monotone"
                   dataKey="water"
                   stroke="#38bdf8"
                   strokeWidth={3}
                   name="Water Level (m)"
                 />
               </LineChart>
             </ResponsiveContainer>
           ) : (
             <p>Load reading history to view the graph.</p>
           )}
 
         </div>
       </section>
 
       {/* RAINFALL GRAPH */}
 
       <section className="chart-section">
         <h2>Rainfall History</h2>
 
         <div className="chart-container">
 
           {chartData.length > 0 ? (
             <ResponsiveContainer width="100%" height={300}>
               <LineChart data={chartData}>
                 <CartesianGrid strokeDasharray="3 3" />
                 <XAxis dataKey="name" />
                 <YAxis />
                 <Tooltip />
 
                 <Line
                   type="monotone"
                   dataKey="rain"
                   stroke="#f59e0b"
                   strokeWidth={3}
                   name="Rainfall (mm/hour)"
                 />
               </LineChart>
             </ResponsiveContainer>
           ) : (
             <p>Load reading history to view rainfall data.</p>
           )}
 
         </div>
       </section>
 
       {/* READING HISTORY TABLE */}
 
       <section className="history-section">
         <h2>Sensor Reading History</h2>
 
         <p>Displaying the latest {readings.length} of up to 20 readings.</p>
 
         <button onClick={getReadings}>
           Refresh Reading History
         </button>
 
         <div className="history-table">
 
           <table>
             <thead>
               <tr>
                 <th>ID</th>
                 <th>Water Level</th>
                 <th>Rainfall</th>
                 <th>Risk</th>
                 <th>Data Source</th>
                 <th>Recorded At</th>
               </tr>
             </thead>
 
             <tbody>
 
               {readings.map((reading, index) => (
                 <tr key={reading.id ?? index}>
                   <td>{reading.id ?? '--'}</td>
 
                   <td>
                     {Number(reading.water_level).toFixed(3)} m
                   </td>
 
                   <td>
                     {Number(reading.rainfall).toFixed(2)} mm/hour
                   </td>
 
                   <td
                     style={{
                       color: riskColor[reading.risk_level] || '#ffffff'
                     }}
                   >
                     {reading.risk_level ?? '--'}
                   </td>
 
                   <td>
                     {reading.data_source ?? 'UNKNOWN'}
                   </td>
 
                   <td>
                     {reading.recorded_at
                       ? new Date(reading.recorded_at).toLocaleString()
                       : '--'}
                   </td>
                 </tr>
               ))}
 
               {readings.length === 0 && (
                 <tr>
                   <td colSpan="6">
                     No history loaded. Click Refresh Reading History.
                   </td>
                 </tr>
               )}
 
             </tbody>
           </table>
 
         </div>
       </section>
 
       <footer>
         <p>FLOODSHIELD | Smart Flood Monitoring Prototype</p>
         <p>Designed for future IoT sensor integration.</p>
         <p>Simulation and manual sensor analysis supported.</p>
       </footer>
 
     </div>
   )
 }
 
 export default App
 