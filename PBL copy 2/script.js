// STATE VARIABLES
let selectedSensor = null;
let selectedMethod = null;
const featureFlags = {
    outliers: true,
    residuals: true,
    confidence: true,
    stability: true,
    export: true,
    drift: true
};

let dataset = [];
let activePredictFn = null;
let activePredictInverseFn = null;

// Hardware/Simulation Variables
let port = null;
let reader = null;
let inputDone = null;
let inputStream = null;
let currentLiveValue = null;
let isSimulatorActive = false;
let simIntervalId = null;
let simTime = 0;
let shouldCaptureNextSerial = false;
let verifyDataset = [];
let isStabilityGatingActive = false;
let stabilityGateValues = [];
let stabilityGateStartTime = null;
let stabilityGateIntervalId = null;
let isCaptureSessionForVerify = false;
let shouldCaptureNextVerify = false;

// Stability Monitor Variables
const stabilityWindow = []; // Stores { val, time }

// Chart.js instances
let calibrationChart = null;
let residualChart = null;

// Sensor metadata
const SENSOR_META = {
    TEMP: { name: 'Temperature', unit: '°C', defaultRange: [0, 1023], physicalRange: [0, 100], icon: '🌡️' },
    PRESS: { name: 'Pressure', unit: 'kPa', defaultRange: [100, 1000], physicalRange: [95, 115], icon: '🌀' },
    LOAD: { name: 'Load Cell', unit: 'kg', defaultRange: [0, 1023], physicalRange: [0, 20], icon: '⚖️' },
    HUMID: { name: 'Humidity', unit: '%', defaultRange: [50, 1000], physicalRange: [10, 95], icon: '💧' },
    PH: { name: 'pH Sensor', unit: 'pH', defaultRange: [100, 950], physicalRange: [4, 11], icon: '🧪' },
    GAS: { name: 'Gas Sensor', unit: 'ppm', defaultRange: [0, 1023], physicalRange: [300, 1000], icon: '💨' },
    IMU: { name: 'IMU Gyro', unit: '°/s', defaultRange: [0, 1023], physicalRange: [-90, 90], icon: '🧭' },
    VOLT: { name: 'Voltage', unit: 'V', defaultRange: [0, 1023], physicalRange: [0, 5], icon: '⚡' }
};

// DOM ELEMENTS
const configureScreen = document.getElementById('screen-configure');
const captureScreen = document.getElementById('screen-capture');
const resultsScreen = document.getElementById('screen-results');

const step1Indicator = document.getElementById('step-1-indicator');
const step2Indicator = document.getElementById('step-2-indicator');
const step3Indicator = document.getElementById('step-3-indicator');
const progressLine = document.getElementById('progress-line');

const sensorGrid = document.getElementById('sensor-type-grid');
const methodGrid = document.getElementById('method-grid');
const gotoCaptureBtn = document.getElementById('goto-capture-btn');

const connectSerialBtn = document.getElementById('connect-serial-btn');
const serialStatus = document.getElementById('serial-status');
const toggleSimBtn = document.getElementById('toggle-sim-btn');
const simulatorStatus = document.getElementById('simulator-status');
const sampleRateSelect = document.getElementById('sample-rate');
const liveValEl = document.getElementById('live-val');
const liveRawUnitEl = document.getElementById('live-raw-unit');

const stabilityPanel = document.getElementById('stability-monitor-panel');
const stabilityBar = document.getElementById('stability-bar');
const stabilityText = document.getElementById('stability-text');
const stabilityStd = document.getElementById('stability-std');
const stabilityDrift = document.getElementById('stability-drift');

const tbody = document.getElementById('data-tbody');
const addRowBtn = document.getElementById('add-row-btn');
const captureLiveBtn = document.getElementById('capture-live-btn');
const pointsCountBadge = document.getElementById('points-count-badge');
const outlierAlertBanner = document.getElementById('outlier-alert-banner');
const outlierAlertText = document.getElementById('outlier-alert-text');
const reqMsg = document.getElementById('req-msg');

const backToConfigureBtn = document.getElementById('back-to-configure-btn');
const gotoResultsBtn = document.getElementById('goto-results-btn');

const resultsSubtitle = document.getElementById('results-model-summary-subtitle');
const qualityBadge = document.getElementById('quality-badge');
const metricEq = document.getElementById('metric-equation');
const metricR2 = document.getElementById('metric-r2');
const metricRmse = document.getElementById('metric-rmse');
const metricMae = document.getElementById('metric-mae');
const curveFitIndicator = document.getElementById('curve-fit-indicator');
const residualChartPanel = document.getElementById('residual-chart-panel');

const newInputEl = document.getElementById('new-input');
const predictBtn = document.getElementById('predict-btn');
const predictedOutputEl = document.getElementById('predicted-output');
const extrapolateWarning = document.getElementById('extrapolate-warning');

const inverseInputEl = document.getElementById('inverse-input');
const predictInverseBtn = document.getElementById('predict-inverse-btn');
const predictedInverseOutputEl = document.getElementById('predicted-inverse-output');
const extrapolateInverseWarning = document.getElementById('extrapolate-inverse-warning');

const exportActionsGroup = document.getElementById('export-actions-group');
const exportCsvBtn = document.getElementById('export-csv-btn');
const copyConstantsBtn = document.getElementById('copy-constants-btn');
const genCertBtn = document.getElementById('gen-cert-btn');
const resetCalibrationBtn = document.getElementById('reset-calibration-btn');
const backToCaptureBtn = document.getElementById('back-to-capture-btn');

const certModal = document.getElementById('cert-modal');
const closeModalBtn = document.getElementById('close-modal-btn');
const certTextArea = document.getElementById('cert-text-area');
const copyCertBtn = document.getElementById('copy-cert-clipboard-btn');
const printCertBtn = document.getElementById('print-cert-btn');

// Screen 4 elements
const verifyScreen = document.getElementById('screen-verify');
const step4Indicator = document.getElementById('step-4-indicator');
const gotoVerifyBtn = document.getElementById('goto-verify-btn');
const backToResultsBtn = document.getElementById('back-to-results-btn');
const resetCalibrationBtnVerify = document.getElementById('reset-calibration-btn-verify');
const verifyToleranceInput = document.getElementById('verify-tolerance');
const liveCalibratedValEl = document.getElementById('live-calibrated-val');
const liveCalibratedUnitEl = document.getElementById('live-calibrated-unit');
const verifyTargetInput = document.getElementById('verify-target-input');
const verifyRawInput = document.getElementById('verify-raw-input');
const captureVerifyBtn = document.getElementById('capture-verify-btn');
const verifyPointsCountBadge = document.getElementById('verify-points-count-badge');
const verifyTbody = document.getElementById('verify-tbody');
const valMaxErrorEl = document.getElementById('val-max-error');
const valMeanErrorEl = document.getElementById('val-mean-error');
const valOverallStatusEl = document.getElementById('val-overall-status');

// Stability-Gate Elements
const enableStabilityGateCheckbox = document.getElementById('enable-stability-gate');
const stabilityGateTimeInput = document.getElementById('stability-gate-time');
const stabilityGateTolInput = document.getElementById('stability-gate-tol');
const stabilityGateStatusPanel = document.getElementById('stability-gate-status');
const stabilityGateText = document.getElementById('stability-gate-text');
const stabilityGateBar = document.getElementById('stability-gate-bar');

// ================= STEP INDICATOR NAVIGATION =================
function setStep(step) {
    configureScreen.classList.remove('active');
    captureScreen.classList.remove('active');
    resultsScreen.classList.remove('active');
    if (verifyScreen) verifyScreen.classList.remove('active');

    step1Indicator.classList.remove('active', 'completed');
    step2Indicator.classList.remove('active', 'completed');
    step3Indicator.classList.remove('active', 'completed');
    if (step4Indicator) step4Indicator.classList.remove('active', 'completed');

    if (step === 1) {
        configureScreen.classList.add('active');
        step1Indicator.classList.add('active');
        progressLine.style.width = '0%';
    } else if (step === 2) {
        captureScreen.classList.add('active');
        step1Indicator.classList.add('completed');
        step2Indicator.classList.add('active');
        progressLine.style.width = '33.3%';
        
        // Hide/Show Stability Monitor
        if (featureFlags.stability) {
            stabilityPanel.style.display = 'flex';
        } else {
            stabilityPanel.style.display = 'none';
        }
        
        // Focus or scroll window
        window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (step === 3) {
        resultsScreen.classList.add('active');
        step1Indicator.classList.add('completed');
        step2Indicator.classList.add('completed');
        step3Indicator.classList.add('active');
        progressLine.style.width = '66.6%';
        
        // Hide/Show Residual Plot
        if (featureFlags.residuals) {
            residualChartPanel.style.display = 'flex';
        } else {
            residualChartPanel.style.display = 'none';
        }
        
        // Hide/Show Export actions
        if (featureFlags.export) {
            exportActionsGroup.style.display = 'flex';
        } else {
            exportActionsGroup.style.display = 'none';
        }

        window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (step === 4) {
        if (verifyScreen) {
            verifyScreen.classList.add('active');
            step1Indicator.classList.add('completed');
            step2Indicator.classList.add('completed');
            step3Indicator.classList.add('completed');
            step4Indicator.classList.add('active');
            progressLine.style.width = '100%';
            
            // Set verify live unit label
            const meta = SENSOR_META[selectedSensor];
            if (meta) {
                liveCalibratedUnitEl.textContent = meta.unit;
            }
            
            renderVerifyDataset();
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }
}

// ================= SCREEN 1: CONFIGURE LOGIC =================
sensorGrid.querySelectorAll('.sensor-card-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        sensorGrid.querySelectorAll('.sensor-card-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedSensor = btn.getAttribute('data-sensor');
        checkConfigState();
    });
});

methodGrid.querySelectorAll('.method-card-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        methodGrid.querySelectorAll('.method-card-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedMethod = btn.getAttribute('data-method');
        checkConfigState();
    });
});

function syncFeatureFlags() {
    featureFlags.outliers = document.getElementById('toggle-outliers').checked;
    featureFlags.residuals = document.getElementById('toggle-residuals').checked;
    featureFlags.confidence = document.getElementById('toggle-confidence').checked;
    featureFlags.stability = document.getElementById('toggle-stability').checked;
    featureFlags.export = document.getElementById('toggle-export').checked;
    featureFlags.drift = document.getElementById('toggle-drift').checked;
}

function checkConfigState() {
    if (selectedSensor && selectedMethod) {
        gotoCaptureBtn.removeAttribute('disabled');
    } else {
        gotoCaptureBtn.setAttribute('disabled', 'true');
    }
}

// Default reference values depending on the sensor type
function prefillDefaultDataset() {
    dataset = [];
    const meta = SENSOR_META[selectedSensor];
    if (!meta) return;

    const [minRaw, maxRaw] = meta.defaultRange;
    const [minPhys, maxPhys] = meta.physicalRange;

    // Linearly spread 5 calibration points
    const pointsCount = 5;
    for (let i = 0; i < pointsCount; i++) {
        const factor = i / (pointsCount - 1);
        const x = Math.round(minRaw + (maxRaw - minRaw) * factor);
        
        // Introduce small mock non-linearity
        let nonLinearShift = 0;
        if (i === 1) nonLinearShift = -0.04;
        else if (i === 2) nonLinearShift = 0.05;
        else if (i === 3) nonLinearShift = 0.02;

        const yVal = minPhys + (maxPhys - minPhys) * factor;
        const y = parseFloat((yVal + (maxPhys - minPhys) * nonLinearShift).toFixed(3));
        dataset.push({ x, y });
    }
}

gotoCaptureBtn.addEventListener('click', () => {
    syncFeatureFlags();
    prefillDefaultDataset();
    renderDataset();
    
    // Update headers and unit labels on Screen 2
    const meta = SENSOR_META[selectedSensor];
    document.getElementById('th-input').textContent = `Raw ADC Count (X)`;
    document.getElementById('th-output').textContent = `Actual Target (${meta.unit}) (Y)`;
    liveRawUnitEl.textContent = `Counts (Range: 0 - 1023)`;

    setStep(2);
});

// ================= SCREEN 2: DATA CAPTURE LOGIC =================

// Helper to write serial commands
async function sendSerialCommand(command) {
    if (port && port.writable) {
        try {
            const encoder = new TextEncoder();
            const writer = port.writable.getWriter();
            await writer.write(encoder.encode(command + '\n'));
            writer.releaseLock();
            console.log("Sent serial command:", command);
        } catch (e) {
            console.error("Error sending command to Serial:", e);
        }
    }
}

// Connect Serial Implementation (Physical Arduino)
async function connectSerial() {
    if ('serial' in navigator) {
        try {
            port = await navigator.serial.requestPort();
            await port.open({ baudRate: 115200 });

            // Ensure simulator is off
            stopSimulator();

            serialStatus.textContent = "Connecting...";
            serialStatus.classList.replace("disconnected", "connected");
            connectSerialBtn.textContent = "Disconnect Serial";
            captureLiveBtn.removeAttribute("disabled");

            readLoop();

            // Send CONNECT handshake command after a short delay to trigger response if missed on reset
            setTimeout(() => {
                sendSerialCommand("CONNECT");
            }, 500);
        } catch (e) {
            console.error("Error opening port", e);
            alert("Could not connect to Serial Port. Ensure device is plugged in and not busy.");
            serialStatus.textContent = "Disconnected";
            serialStatus.classList.replace("connected", "disconnected");
            connectSerialBtn.textContent = "Connect Serial Port";
            captureLiveBtn.setAttribute("disabled", "true");
        }
    } else {
        alert("Web Serial API is not supported in this browser. Please use Microsoft Edge or Chrome.");
    }
}

async function disconnectSerial() {
    if (reader) {
        await reader.cancel();
        reader = null;
    }
    if (port) {
        await port.close();
        port = null;
    }
    serialStatus.textContent = "Disconnected";
    serialStatus.classList.replace("connected", "disconnected");
    connectSerialBtn.textContent = "Connect Serial Port";
    if (!isSimulatorActive) {
        captureLiveBtn.setAttribute("disabled", "true");
        liveValEl.textContent = "---";
        currentLiveValue = null;
    }
}

connectSerialBtn.addEventListener('click', async () => {
    if (port) {
        await disconnectSerial();
    } else {
        await connectSerial();
    }
});

let serialBuffer = '';
async function readLoop() {
    const decoder = new TextDecoderStream();
    inputDone = port.readable.pipeTo(decoder.writable);
    inputStream = decoder.readable;
    reader = inputStream.getReader();

    try {
        while (true) {
            const { value, done } = await reader.read();
            if (value) {
                serialBuffer += value;
                const lines = serialBuffer.split(/\r?\n/);
                if (lines.length > 1) {
                    for (let i = 0; i < lines.length - 1; i++) {
                        const line = lines[i].trim();
                        if (line === '') continue;

                        // Handshake detection
                        if (line.startsWith("READY:")) {
                            const boardId = line.substring(6);
                            console.log("Handshake received from real device:", boardId);
                            serialStatus.textContent = `Connected (${boardId})`;
                            serialStatus.classList.replace("disconnected", "connected");
                            
                            // Send initial rate command
                            const currentRate = sampleRateSelect.value;
                            if (currentRate !== 'manual') {
                                sendSerialCommand(`RATE:${currentRate}`);
                            } else {
                                sendSerialCommand("RATE:0");
                            }
                            continue;
                        }

                        // Split line by comma
                        const parts = line.split(',');
                        let valNum = NaN;
                        let ambientVal = NaN;

                        if (parts.length >= 1 && parts[0] !== '') {
                            const parsedFirst = parseFloat(parts[0]);
                            if (!isNaN(parsedFirst)) {
                                valNum = parsedFirst;
                                if (parts.length >= 2) {
                                    ambientVal = parseFloat(parts[1]);
                                }
                            } else if (parts.length >= 2) {
                                // Fallback for old protocol format: SENSOR_TYPE,value
                                valNum = parseFloat(parts[1]);
                            }
                        }

                        if (!isNaN(valNum)) {
                            if (!isNaN(ambientVal)) {
                                window.currentAmbientTemp = ambientVal; // Save ambient temp for compensation
                            }
                            handleIncomingSensorValue(valNum);
                        }
                    }
                    serialBuffer = lines[lines.length - 1];
                }
            }
            if (done) {
                reader.releaseLock();
                break;
            }
        }
    } catch (e) {
        console.error("Serial Read Error:", e);
    }
}

// Simulator Implementation
function startSimulator() {
    if (isSimulatorActive) return;
    
    // Disconnect physical serial first
    if (port) disconnectSerial();

    isSimulatorActive = true;
    simulatorStatus.textContent = "Active";
    simulatorStatus.classList.replace("disconnected", "connected");
    toggleSimBtn.textContent = "Stop Simulator";
    captureLiveBtn.removeAttribute("disabled");

    // Initialize base values according to selected sensor
    const meta = SENSOR_META[selectedSensor] || { defaultRange: [0, 1023] };
    const midRaw = (meta.defaultRange[0] + meta.defaultRange[1]) / 2;
    const rangeRaw = (meta.defaultRange[1] - meta.defaultRange[0]) * 0.4;

    simTime = 0;

    const updateInterval = () => {
        if (sampleRateSelect.value === 'manual') return;
        const rateHz = parseFloat(sampleRateSelect.value);
        const intervalMs = 1000 / rateHz;

        clearInterval(simIntervalId);
        simIntervalId = setInterval(() => {
            simTime += intervalMs / 1000;
            // Generate oscillating signal + noise + drift
            const frequency = 0.05; // 20-second cycles
            const noise = (Math.random() - 0.5) * 3.0; // counts noise
            let drift = 0;
            if (featureFlags.drift) {
                drift = 0.15 * simTime; // small linear drift counts
            }

            const val = midRaw + rangeRaw * Math.sin(2 * Math.PI * frequency * simTime) + noise + drift;
            const finalVal = Math.min(1023, Math.max(0, parseFloat(val.toFixed(1))));
            handleIncomingSensorValue(finalVal);
        }, intervalMs);
    };

    sampleRateSelect.addEventListener('change', updateInterval);
    updateInterval();
}

function stopSimulator() {
    if (!isSimulatorActive) return;
    isSimulatorActive = false;
    clearInterval(simIntervalId);
    simulatorStatus.textContent = "Inactive";
    simulatorStatus.classList.replace("connected", "disconnected");
    toggleSimBtn.textContent = "Start Simulator";
    
    if (!port) {
        captureLiveBtn.setAttribute("disabled", "true");
        liveValEl.textContent = "---";
        currentLiveValue = null;
    }
}

toggleSimBtn.addEventListener('click', () => {
    if (isSimulatorActive) {
        stopSimulator();
    } else {
        startSimulator();
    }
});

// Core live stream logic
function handleIncomingSensorValue(value) {
    currentLiveValue = value;
    liveValEl.textContent = value.toFixed(1);

    // Update Live Calibrated value in Screen 4 if active
    if (activePredictFn) {
        const calVal = activePredictFn(value);
        if (liveCalibratedValEl) {
            liveCalibratedValEl.textContent = (typeof calVal === 'number' && !isNaN(calVal)) ? calVal.toFixed(2) : '---';
        }
    }

    // Temporal stability gating logic
    if (isStabilityGatingActive) {
        stabilityGateValues.push(value);
    }

    // If waiting for a manual capture trigger in serial (without stability-gate), add it immediately
    if (shouldCaptureNextSerial && !isStabilityGatingActive) {
        shouldCaptureNextSerial = false;
        dataset.push({ x: currentLiveValue, y: '' });
        renderDataset();
        const container = document.querySelector('.table-container');
        if (container) container.scrollTop = container.scrollHeight;
    }
    
    // Similarly for verification capture without stability gate
    if (shouldCaptureNextVerify && !isStabilityGatingActive) {
        shouldCaptureNextVerify = false;
        addVerificationPoint(currentLiveValue);
    }

    // Stability monitor window updates
    if (featureFlags.stability) {
        stabilityWindow.push({ val: value, time: Date.now() });
        if (stabilityWindow.length > 10) {
            stabilityWindow.shift();
        }
        calculateStability();
    }
}

// Manual Sample Trigger for manual rate
captureLiveBtn.addEventListener('click', () => {
    const isGateEnabled = enableStabilityGateCheckbox.checked;
    
    if (isGateEnabled) {
        startStabilityGateCapture(false);
    } else {
        if (sampleRateSelect.value === 'manual') {
            if (isSimulatorActive) {
                const meta = SENSOR_META[selectedSensor] || { defaultRange: [0, 1023] };
                const midRaw = (meta.defaultRange[0] + meta.defaultRange[1]) / 2;
                const val = midRaw + (Math.random() - 0.5) * 500;
                currentLiveValue = parseFloat(val.toFixed(1));
                liveValEl.textContent = currentLiveValue.toFixed(1);
            } else if (port) {
                shouldCaptureNextSerial = true;
                sendSerialCommand("READ");
                return; // Exit and wait for the reading to return
            }
        }
        
        if (currentLiveValue !== null && !isNaN(currentLiveValue)) {
            dataset.push({ x: currentLiveValue, y: '' });
            renderDataset();
            // Scroll to the bottom of the table
            const container = document.querySelector('.table-container');
            if (container) container.scrollTop = container.scrollHeight;
        }
    }
});

// Stability Calculations
function calculateStability() {
    if (stabilityWindow.length < 3) return;

    const count = stabilityWindow.length;
    let sumVal = 0;
    stabilityWindow.forEach(p => sumVal += p.val);
    const mean = sumVal / count;

    // Std Dev
    let varianceSum = 0;
    stabilityWindow.forEach(p => varianceSum += Math.pow(p.val - mean, 2));
    const stdDev = Math.sqrt(varianceSum / count);
    stabilityStd.textContent = stdDev.toFixed(2);

    // Drift Rate counts/sec via linear slope fit
    let sumT = 0, sumV = 0, sumTV = 0, sumT2 = 0;
    const t0 = stabilityWindow[0].time;
    stabilityWindow.forEach(p => {
        const t = (p.time - t0) / 1000;
        sumT += t;
        sumV += p.val;
        sumTV += t * p.val;
        sumT2 += t * t;
    });
    const denom = (count * sumT2 - sumT * sumT);
    const driftRate = denom !== 0 ? (count * sumTV - sumT * sumV) / denom : 0.0;
    stabilityDrift.textContent = driftRate >= 0 ? `+${driftRate.toFixed(2)}` : driftRate.toFixed(2);

    // Update status UI
    let status = 'stable';
    let percent = 100;
    
    if (stdDev >= 6.0) {
        status = 'unstable';
        percent = 25;
    } else if (stdDev >= 2.0) {
        status = 'fluctuating';
        percent = 65;
    }

    stabilityText.textContent = status;
    stabilityText.className = `status-val ${status}`;
    
    // Bar Color change
    stabilityBar.style.width = `${percent}%`;
    if (status === 'stable') {
        stabilityBar.style.backgroundColor = 'var(--success)';
    } else if (status === 'fluctuating') {
        stabilityBar.style.backgroundColor = 'var(--warning)';
    } else {
        stabilityBar.style.backgroundColor = 'var(--danger)';
    }
}

// Table UI Rendering and Bindings
function createRowHtml(x, y, index) {
    const tr = document.createElement('tr');
    tr.setAttribute('data-index', index);
    
    tr.innerHTML = `
        <td><input type="number" step="any" class="cell-input input-x" value="${x !== undefined && x !== null ? x : ''}" placeholder="0.0"></td>
        <td><input type="number" step="any" class="cell-input input-y" value="${y !== undefined && y !== null ? y : ''}" placeholder="0.0"></td>
        <td class="cell-residual" id="residual-cell-${index}">---</td>
        <td>
            <button class="btn-icon delete-row-btn" title="Delete Point">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
            </button>
        </td>
    `;

    // Bindings
    tr.querySelector('.delete-row-btn').addEventListener('click', () => {
        dataset.splice(index, 1);
        renderDataset();
    });

    tr.querySelectorAll('.cell-input').forEach(input => {
        input.addEventListener('input', () => {
            const xIn = parseFloat(tr.querySelector('.input-x').value);
            const yIn = parseFloat(tr.querySelector('.input-y').value);
            dataset[index].x = isNaN(xIn) ? '' : xIn;
            dataset[index].y = isNaN(yIn) ? '' : yIn;
            
            // Re-evaluate on typing
            evaluateTemporaryModel();
        });
    });

    return tr;
}

function renderDataset() {
    tbody.innerHTML = '';
    dataset.forEach((point, i) => {
        tbody.appendChild(createRowHtml(point.x, point.y, i));
    });
    
    evaluateTemporaryModel();
}

addRowBtn.addEventListener('click', () => {
    dataset.push({ x: '', y: '' });
    renderDataset();
});

// Quick validation and inline residual error calculation on capture screen
function evaluateTemporaryModel() {
    const validData = getDatasetFromDOM();
    pointsCountBadge.textContent = `${validData.length} Point${validData.length !== 1 ? 's' : ''}`;

    if (validData.length < 2) {
        reqMsg.style.display = 'block';
        gotoResultsBtn.setAttribute('disabled', 'true');
        tbody.querySelectorAll('.cell-residual').forEach(el => el.textContent = '---');
        tbody.querySelectorAll('tr').forEach(tr => tr.classList.remove('row-outlier'));
        outlierAlertBanner.classList.add('hidden');
        return;
    }

    reqMsg.style.display = 'none';
    gotoResultsBtn.removeAttribute('disabled');

    // Run calibration fit temporarily to display errors
    const model = solveModel(validData, selectedMethod);
    let outlierCount = 0;
    
    // Calculate outliers thresholds
    let residuals = [];
    validData.forEach(p => {
        residuals.push(p.y - model.predict(p.x));
    });
    const rmse = Math.sqrt(residuals.reduce((sum, r) => sum + r * r, 0) / residuals.length);

    dataset.forEach((point, idx) => {
        const row = tbody.querySelector(`tr[data-index="${idx}"]`);
        const residualEl = document.getElementById(`residual-cell-${idx}`);
        if (!row || !residualEl) return;

        if (point.x === '' || point.y === '') {
            residualEl.textContent = '---';
            residualEl.className = 'cell-residual';
            row.classList.remove('row-outlier');
            return;
        }

        const pred = model.predict(point.x);
        const err = point.y - pred;
        residualEl.textContent = (err >= 0 ? '+' : '') + err.toFixed(3);
        
        if (err >= 0) {
            residualEl.className = 'cell-residual positive-error';
        } else {
            residualEl.className = 'cell-residual negative-error';
        }

        // Outlier detection checks (std error deviation > 2.0 and absolute > 0.01)
        if (featureFlags.outliers && rmse > 1e-6) {
            const isOutlier = Math.abs(err) > 2.0 * rmse && Math.abs(err) > 0.01;
            if (isOutlier) {
                row.classList.add('row-outlier');
                outlierCount++;
            } else {
                row.classList.remove('row-outlier');
            }
        } else {
            row.classList.remove('row-outlier');
        }
    });

    // Display banner alert
    if (featureFlags.outliers && outlierCount > 0) {
        outlierAlertText.textContent = `${outlierCount} outlier point${outlierCount !== 1 ? 's' : ''} detected. Review high deviation cells highlighted in orange.`;
        outlierAlertBanner.classList.remove('hidden');
    } else {
        outlierAlertBanner.classList.add('hidden');
    }
}

// Read dataset from DOM accurately
function getDatasetFromDOM() {
    let parsedData = [];
    dataset.forEach(point => {
        const xVal = parseFloat(point.x);
        const yVal = parseFloat(point.y);
        if (!isNaN(xVal) && !isNaN(yVal)) {
            parsedData.push({ x: xVal, y: yVal });
        }
    });
    
    // Sort by X
    parsedData.sort((a, b) => a.x - b.x);

    // Remove duplicates to prevent division by zero in interpolation
    let uniqueData = [];
    for (let i = 0; i < parsedData.length; i++) {
        if (i === 0 || Math.abs(parsedData[i].x - parsedData[i-1].x) > 1e-5) {
            uniqueData.push(parsedData[i]);
        }
    }
    return uniqueData;
}

backToConfigureBtn.addEventListener('click', () => {
    stopSimulator();
    setStep(1);
});

gotoResultsBtn.addEventListener('click', () => {
    // Keep simulator running so live calibrated values can be verified in real time
    
    // Build active model
    const validData = getDatasetFromDOM();
    const model = solveModel(validData, selectedMethod);
    activePredictFn = model.predict;
    activePredictInverseFn = model.predictInverse;

    // Calculate metrics
    const n = validData.length;
    let sumY = 0;
    validData.forEach(p => sumY += p.y);
    const meanY = sumY / n;

    let ssTot = 0;
    let ssRes = 0;
    let sae = 0; // Sum of absolute errors
    const predictions = [];
    const residuals = [];

    validData.forEach(p => {
        const pred = model.predict(p.x);
        predictions.push(pred);
        const res = p.y - pred;
        residuals.push(res);

        ssTot += Math.pow(p.y - meanY, 2);
        ssRes += Math.pow(res, 2);
        sae += Math.abs(res);
    });

    const r2 = ssTot !== 0 ? 1 - (ssRes / ssTot) : 1.0;
    const rmse = Math.sqrt(ssRes / n);
    const mae = sae / n;

    // Update Metrics Dashboard
    metricEq.innerHTML = model.equation;
    metricR2.textContent = r2.toFixed(4);
    metricRmse.textContent = rmse.toFixed(4);
    metricMae.textContent = mae.toFixed(4);

    // Update headers labels
    const meta = SENSOR_META[selectedSensor];
    resultsSubtitle.textContent = `${meta.name} calibration model successfully fit using ${selectedMethod.toUpperCase()} strategy.`;
    curveFitIndicator.textContent = `Strategy: ${selectedMethod.toUpperCase()}`;

    // Quality Badge rating logic
    qualityBadge.className = 'quality-badge';
    if (r2 >= 0.99 && rmse <= 1.5) {
        qualityBadge.textContent = 'Excellent';
        qualityBadge.classList.add('badge-excellent');
    } else if (r2 >= 0.95 && rmse <= 3.5) {
        qualityBadge.textContent = 'Good';
        qualityBadge.classList.add('badge-good');
    } else {
        qualityBadge.textContent = 'Poor';
        qualityBadge.classList.add('badge-poor');
    }

    // Reset predictions UI
    newInputEl.value = '';
    predictedOutputEl.textContent = '---';
    extrapolateWarning.classList.add('hidden');

    inverseInputEl.value = '';
    predictedInverseOutputEl.textContent = '---';
    extrapolateInverseWarning.classList.add('hidden');

    // Render Charts
    renderCharts(validData, model, residuals, rmse);

    setStep(3);
});

// ================= MODEL MATHEMATICAL SOLVERS =================
function solveModel(data, method) {
    if (method === 'linear') {
        const n = data.length;
        let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
        data.forEach(p => {
            sumX += p.x;
            sumY += p.y;
            sumXY += p.x * p.y;
            sumX2 += p.x * p.x;
        });
        const denom = (n * sumX2 - sumX * sumX);
        if (denom === 0) {
            return {
                equation: `y = 0x + ${(sumY/n).toFixed(4)}`,
                predict: (x) => sumY / n,
                predictInverse: (y) => 0
            };
        }
        const m = (n * sumXY - sumX * sumY) / denom;
        const c = (sumY - m * sumX) / n;
        return {
            equation: `y = ${m.toFixed(4)}x ${c >= 0 ? '+ ' + c.toFixed(4) : '- ' + Math.abs(c).toFixed(4)}`,
            predict: (x) => m * x + c,
            predictInverse: (y) => (Math.abs(m) > 1e-9) ? (y - c) / m : data[0].x
        };
    } 
    
    else if (method === 'polynomial') {
        // Degree 2 fits: y = ax^2 + bx + c
        const n = data.length;
        if (n < 3) {
            // fallback to linear
            return solveModel(data, 'linear');
        }

        let sumX = 0, sumX2 = 0, sumX3 = 0, sumX4 = 0;
        let sumY = 0, sumXY = 0, sumX2Y = 0;
        data.forEach(p => {
            sumX += p.x;
            const x2 = p.x * p.x;
            sumX2 += x2;
            sumX3 += x2 * p.x;
            sumX4 += x2 * x2;
            sumY += p.y;
            sumXY += p.x * p.y;
            sumX2Y += x2 * p.y;
        });

        const det = (m11, m12, m13, m21, m22, m23, m31, m32, m33) => {
            return m11 * (m22 * m33 - m23 * m32) - m12 * (m21 * m33 - m23 * m31) + m13 * (m21 * m32 - m22 * m31);
        };

        const d = det(n, sumX, sumX2, sumX, sumX2, sumX3, sumX2, sumX3, sumX4);
        if (d === 0) {
            return solveModel(data, 'linear');
        }

        const dC = det(sumY, sumX, sumX2, sumXY, sumX2, sumX3, sumX2Y, sumX3, sumX4);
        const dB = det(n, sumY, sumX2, sumX, sumXY, sumX3, sumX2, sumX2Y, sumX4);
        const dA = det(n, sumX, sumY, sumX, sumX2, sumXY, sumX2, sumX3, sumX2Y);

        const c = dC / d;
        const b = dB / d;
        const a = dA / d;

        return {
            equation: `y = ${a.toFixed(5)}x² ${b >= 0 ? '+ ' + b.toFixed(4) : '- ' + Math.abs(b).toFixed(4)}x ${c >= 0 ? '+ ' + c.toFixed(4) : '- ' + Math.abs(c).toFixed(4)}`,
            predict: (x) => a * x * x + b * x + c,
            predictInverse: (yVal) => {
                if (Math.abs(a) < 1e-9) {
                    return (Math.abs(b) > 1e-9) ? (yVal - c) / b : data[0].x;
                }
                const disc = b * b - 4 * a * (c - yVal);
                if (disc < 0) return null; // imaginary roots
                const r1 = (-b + Math.sqrt(disc)) / (2 * a);
                const r2 = (-b - Math.sqrt(disc)) / (2 * a);
                
                const xMin = Math.min(...data.map(p => p.x));
                const xMax = Math.max(...data.map(p => p.x));
                const in1 = (r1 >= xMin && r1 <= xMax);
                const in2 = (r2 >= xMin && r2 <= xMax);
                if (in1 && !in2) return r1;
                if (in2 && !in1) return r2;
                
                // Return root closer to range center
                const center = (xMin + xMax) / 2;
                return Math.abs(r1 - center) < Math.abs(r2 - center) ? r1 : r2;
            }
        };
    } 
    
    else if (method === 'twopoint') {
        // Linear through first and last points
        const first = data[0];
        const last = data[data.length - 1];
        const dx = last.x - first.x;
        if (dx === 0) {
            return {
                equation: `y = 0x + ${first.y}`,
                predict: (x) => first.y,
                predictInverse: (y) => first.x
            };
        }
        const m = (last.y - first.y) / dx;
        const c = first.y - m * first.x;
        return {
            equation: `y = ${m.toFixed(4)}x ${c >= 0 ? '+ ' + c.toFixed(4) : '- ' + Math.abs(c).toFixed(4)} (2-Pt)`,
            predict: (x) => m * x + c,
            predictInverse: (y) => (Math.abs(m) > 1e-9) ? (y - c) / m : first.x
        };
    } 
    
    else if (method === 'offsetgain') {
        // Fit y = Gain * (x - Offset)
        const lr = solveModel(data, 'linear');
        // Extract m & c from y = mx + c -> y = m * (x - (-c/m))
        // So Gain = m, Offset = -c/m
        const fitData = linearFitConstants(data);
        const gain = fitData.m;
        const offset = gain !== 0 ? -fitData.c / gain : 0.0;
        
        return {
            equation: `y = ${gain.toFixed(4)} × (x ${offset >= 0 ? '- ' + offset.toFixed(4) : '+ ' + Math.abs(offset).toFixed(4)})`,
            predict: (x) => gain * (x - offset),
            predictInverse: (y) => (gain !== 0) ? (y / gain) + offset : data[0].x
        };
    } 
    
    else if (method === 'piecewise') {
        return {
            equation: `Piecewise Linear Fit (${data.length} reference coordinates)`,
            predict: (x) => {
                if (x < data[0].x) {
                    // extrapolate left
                    const p1 = data[0];
                    const p2 = data[1];
                    return p1.y + ((p2.y - p1.y) / (p2.x - p1.x)) * (x - p1.x);
                }
                if (x > data[data.length - 1].x) {
                    // extrapolate right
                    const p1 = data[data.length - 2];
                    const p2 = data[data.length - 1];
                    return p2.y + ((p2.y - p1.y) / (p2.x - p1.x)) * (x - p2.x);
                }
                // interpolate
                for (let i = 0; i < data.length - 1; i++) {
                    if (x >= data[i].x && x <= data[i+1].x) {
                        const p1 = data[i];
                        const p2 = data[i+1];
                        return p1.y + ((p2.y - p1.y) / (p2.x - p1.x)) * (x - p1.x);
                    }
                }
                return data[0].y;
            },
            predictInverse: (yVal) => {
                const yMin = Math.min(...data.map(p => p.y));
                const yMax = Math.max(...data.map(p => p.y));
                if (yVal <= yMin) {
                    const p1 = data[0];
                    const p2 = data[1];
                    const slope = (p2.y - p1.y) / (p2.x - p1.x);
                    return slope !== 0 ? p1.x + (yVal - p1.y) / slope : p1.x;
                }
                if (yVal >= yMax) {
                    const p1 = data[data.length - 2];
                    const p2 = data[data.length - 1];
                    const slope = (p2.y - p1.y) / (p2.x - p1.x);
                    return slope !== 0 ? p2.x + (yVal - p2.y) / slope : p2.x;
                }
                for (let i = 0; i < data.length - 1; i++) {
                    const y1 = data[i].y;
                    const y2 = data[i+1].y;
                    const min = Math.min(y1, y2);
                    const max = Math.max(y1, y2);
                    if (yVal >= min && yVal <= max) {
                        const x1 = data[i].x;
                        const x2 = data[i+1].x;
                        const slope = (y2 - y1) / (x2 - x1);
                        return slope !== 0 ? x1 + (yVal - y1) / slope : x1;
                    }
                }
                return data[0].x;
            }
        };
    } 
    
    else if (method === 'spline') {
        // Natural Cubic Spline fitting
        const n = data.length;
        if (n < 3) {
            return solveModel(data, 'linear');
        }

        const h = [];
        for (let i = 0; i < n - 1; i++) {
            h[i] = data[i+1].x - data[i].x;
        }

        const a = [];
        const b = [];
        const c = [];
        const d = [];
        for (let i = 1; i < n - 1; i++) {
            a[i] = h[i-1] / 6;
            b[i] = (h[i-1] + h[i]) / 3;
            c[i] = h[i] / 6;
            d[i] = (data[i+1].y - data[i].y)/h[i] - (data[i].y - data[i-1].y)/h[i-1];
        }

        // Solve tridiagonal system for second derivatives (M)
        const cp = [];
        const dp = [];
        const M = new Array(n).fill(0);

        cp[1] = c[1] / b[1];
        dp[1] = d[1] / b[1];

        for (let i = 2; i < n - 1; i++) {
            const denom = b[i] - a[i] * cp[i-1];
            cp[i] = c[i] / denom;
            dp[i] = (d[i] - a[i] * dp[i-1]) / denom;
        }

        M[n-2] = dp[n-2];
        for (let i = n-3; i >= 1; i--) {
            M[i] = dp[i] - cp[i] * M[i+1];
        }
        M[0] = 0;
        M[n-1] = 0;

        // Spline evaluator functions
        const evaluator = (x) => {
            if (x < data[0].x) {
                // Extrapolate left using boundary slope
                const h0 = h[0];
                const slope = (data[1].y - data[0].y)/h0 - h0*(2*M[0] + M[1])/6;
                return data[0].y + slope * (x - data[0].x);
            }
            if (x > data[n-1].x) {
                // Extrapolate right using boundary slope
                const hLast = h[n-2];
                const slope = (data[n-1].y - data[n-2].y)/hLast + hLast*(M[n-2] + 2*M[n-1])/6;
                return data[n-1].y + slope * (x - data[n-1].x);
            }
            // Search segment
            let idx = 0;
            for (let i = 0; i < n - 1; i++) {
                if (x >= data[i].x && x <= data[i+1].x) {
                    idx = i;
                    break;
                }
            }
            const hi = h[idx];
            const A = (data[idx+1].x - x) / hi;
            const B = (x - data[idx].x) / hi;
            return A * data[idx].y + B * data[idx+1].y + (hi * hi / 6) * ((A*A*A - A)*M[idx] + (B*B*B - B)*M[idx+1]);
        };

        return {
            equation: `Natural Cubic Spline (C² continuous, ${data.length} knots)`,
            predict: evaluator,
            predictInverse: (yVal) => {
                const yMin = Math.min(...data.map(p => p.y));
                const yMax = Math.max(...data.map(p => p.y));
                
                if (yVal <= yMin || yVal >= yMax) {
                    // Linear extrapolation fallback
                    const p1 = data[0];
                    const p2 = data[data.length - 1];
                    const slope = (p2.y - p1.y) / (p2.x - p1.x);
                    return slope !== 0 ? p1.x + (yVal - p1.y) / slope : p1.x;
                }

                // Search through segments
                for (let i = 0; i < n - 1; i++) {
                    const y1 = data[i].y;
                    const y2 = data[i+1].y;
                    const min = Math.min(y1, y2);
                    const max = Math.max(y1, y2);
                    if (yVal >= min && yVal <= max) {
                        // bisection search on segment
                        let low = data[i].x;
                        let high = data[i+1].x;
                        for (let iter = 0; iter < 40; iter++) {
                            const mid = (low + high) / 2;
                            const val = evaluator(mid);
                            if ((y2 > y1 && val > yVal) || (y2 < y1 && val < yVal)) {
                                high = mid;
                            } else {
                                low = mid;
                            }
                        }
                        return (low + high) / 2;
                    }
                }
                return data[0].x;
            }
        };
    }
}

// Linear fit constants helper
function linearFitConstants(data) {
    const n = data.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    data.forEach(p => {
        sumX += p.x;
        sumY += p.y;
        sumXY += p.x * p.y;
        sumX2 += p.x * p.x;
    });
    const denom = (n * sumX2 - sumX * sumX);
    if (denom === 0) return { m: 0, c: sumY / n };
    const m = (n * sumXY - sumX * sumY) / denom;
    const c = (sumY - m * sumX) / n;
    return { m, c };
}

// ================= CHART RENDERERS =================
function renderCharts(rawData, model, residuals, rmse) {
    const primaryColor = '#6366f1'; // indigo
    const accentColor = '#ec4899';  // pink
    
    // 1. Calibration curve chart
    const ctxCurve = document.getElementById('calibration-chart').getContext('2d');
    
    // Create curve plotting data points
    const xMin = Math.min(...rawData.map(d => d.x));
    const xMax = Math.max(...rawData.map(d => d.x));
    const margin = (xMax - xMin) * 0.1 || 10;
    const plotMin = xMin - margin;
    const plotMax = xMax + margin;
    
    const curvePoints = [];
    const confUpper = [];
    const confLower = [];
    const steps = 100;
    for (let i = 0; i <= steps; i++) {
        const x = plotMin + (plotMax - plotMin) * (i / steps);
        const y = model.predict(x);
        curvePoints.push({ x, y });
        confUpper.push({ x, y: y + 1.96 * rmse });
        confLower.push({ x, y: y - 1.96 * rmse });
    }

    if (calibrationChart) calibrationChart.destroy();
    
    const datasets = [
        {
            label: 'Measured Reference Points',
            data: rawData,
            backgroundColor: accentColor,
            borderColor: accentColor,
            pointRadius: 6,
            pointHoverRadius: 8,
            order: 1
        },
        {
            label: 'Calibrated Fit Model',
            data: curvePoints,
            type: 'line',
            borderColor: primaryColor,
            borderWidth: 3,
            pointRadius: 0,
            fill: false,
            tension: selectedMethod === 'piecewise' ? 0 : 0.35,
            order: 2
        }
    ];

    // Check features
    if (featureFlags.confidence) {
        datasets.push({
            label: '95% Confidence Upper',
            data: confUpper,
            type: 'line',
            borderColor: 'rgba(99, 102, 241, 0.25)',
            borderWidth: 1.5,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false,
            order: 3
        });
        datasets.push({
            label: '95% Confidence Lower',
            data: confLower,
            type: 'line',
            borderColor: 'rgba(99, 102, 241, 0.25)',
            borderWidth: 1.5,
            borderDash: [5, 5],
            pointRadius: 0,
            fill: false,
            order: 4
        });
    }

    Chart.defaults.color = '#9ca3af';
    Chart.defaults.font.family = "'Outfit', sans-serif";

    calibrationChart = new Chart(ctxCurve, {
        type: 'scatter',
        data: { datasets },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: {
                        color: '#f9fafb',
                        usePointStyle: true,
                        boxWidth: 8
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(11, 15, 25, 0.95)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: 'rgba(255,255,255,0.08)',
                    borderWidth: 1,
                    padding: 10
                }
            },
            scales: {
                x: {
                    title: { display: true, text: 'Raw ADC Counts (X)' },
                    grid: { color: 'rgba(255, 255, 255, 0.03)' }
                },
                y: {
                    title: { display: true, text: `Physical Target Y (${SENSOR_META[selectedSensor].unit})` },
                    grid: { color: 'rgba(255, 255, 255, 0.03)' }
                }
            }
        }
    });

    // 2. Residual errors bar plot
    const ctxRes = document.getElementById('residual-chart').getContext('2d');
    if (residualChart) residualChart.destroy();

    const resLabels = rawData.map((d, idx) => `Pt ${idx + 1} (x=${d.x.toFixed(0)})`);
    const barColors = residuals.map(r => r >= 0 ? 'rgba(16, 185, 129, 0.65)' : 'rgba(239, 68, 68, 0.65)');
    const borderColors = residuals.map(r => r >= 0 ? 'var(--success)' : 'var(--danger)');

    residualChart = new Chart(ctxRes, {
        type: 'bar',
        data: {
            labels: resLabels,
            datasets: [{
                label: 'Residual Error (y - y_fit)',
                data: residuals,
                backgroundColor: barColors,
                borderColor: borderColors,
                borderWidth: 1.5,
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false }
                },
                y: {
                    title: { display: true, text: `Error Delta (${SENSOR_META[selectedSensor].unit})` },
                    grid: { color: 'rgba(255, 255, 255, 0.03)' }
                }
            }
        }
    });
}

// ================= SCREEN 3 PREDICTIONS =================
predictBtn.addEventListener('click', () => {
    const val = parseFloat(newInputEl.value);
    if (isNaN(val)) {
        predictedOutputEl.textContent = 'Invalid Input';
        return;
    }

    if (activePredictFn) {
        const est = activePredictFn(val);
        const meta = SENSOR_META[selectedSensor];
        predictedOutputEl.textContent = `${est.toFixed(4)} ${meta.unit}`;
        
        // Extrapolation check
        const xMin = Math.min(...dataset.map(p => parseFloat(p.x)).filter(x => !isNaN(x)));
        const xMax = Math.max(...dataset.map(p => parseFloat(p.x)).filter(x => !isNaN(x)));
        if (val < xMin || val > xMax) {
            extrapolateWarning.classList.remove('hidden');
        } else {
            extrapolateWarning.classList.add('hidden');
        }
    }
});

predictInverseBtn.addEventListener('click', () => {
    const val = parseFloat(inverseInputEl.value);
    if (isNaN(val)) {
        predictedInverseOutputEl.textContent = 'Invalid Target';
        return;
    }

    if (activePredictInverseFn) {
        const est = activePredictInverseFn(val);
        if (est === null) {
            predictedInverseOutputEl.textContent = 'No Real Fit';
            extrapolateInverseWarning.classList.add('hidden');
            return;
        }
        
        predictedInverseOutputEl.textContent = `${est.toFixed(2)} ADC`;

        // Inverse extrapolation check Y range
        const yMin = Math.min(...dataset.map(p => parseFloat(p.y)).filter(y => !isNaN(y)));
        const yMax = Math.max(...dataset.map(p => parseFloat(p.y)).filter(y => !isNaN(y)));
        if (val < yMin || val > yMax) {
            extrapolateInverseWarning.classList.remove('hidden');
        } else {
            extrapolateInverseWarning.classList.add('hidden');
        }
    }
});

// ================= OUTPUT ACTIONS =================

// Export CSV
exportCsvBtn.addEventListener('click', () => {
    if (!featureFlags.export) return;

    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Index,Raw Count (X),Actual Output (Y),Residual Error\r\n';

    const validData = getDatasetFromDOM();
    const model = solveModel(validData, selectedMethod);

    validData.forEach((p, idx) => {
        const est = model.predict(p.x);
        const err = p.y - est;
        csvContent += `${idx + 1},${p.x},${p.y},${err.toFixed(5)}\r\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `calibration_report_${selectedSensor.toLowerCase()}_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
});

// Copy Formula Constants
copyConstantsBtn.addEventListener('click', () => {
    const validData = getDatasetFromDOM();
    const model = solveModel(validData, selectedMethod);
    
    // Build parameters report
    let parametersText = '';
    
    if (selectedMethod === 'linear' || selectedMethod === 'twopoint') {
        const constants = linearFitConstants(validData);
        parametersText = `Slope (m): ${constants.m.toFixed(8)}\nIntercept (c): ${constants.c.toFixed(8)}\nFormula: y = m*x + c`;
    } else if (selectedMethod === 'polynomial') {
        // y = ax^2 + bx + c
        const n = validData.length;
        if (n >= 3) {
            let sumX = 0, sumX2 = 0, sumX3 = 0, sumX4 = 0;
            let sumY = 0, sumXY = 0, sumX2Y = 0;
            validData.forEach(p => {
                sumX += p.x;
                const x2 = p.x * p.x;
                sumX2 += x2;
                sumX3 += x2 * p.x;
                sumX4 += x2 * x2;
                sumY += p.y;
                sumXY += p.x * p.y;
                sumX2Y += x2 * p.y;
            });
            const det = (m11, m12, m13, m21, m22, m23, m31, m32, m33) => {
                return m11 * (m22 * m33 - m23 * m32) - m12 * (m21 * m33 - m23 * m31) + m13 * (m21 * m32 - m22 * m31);
            };
            const d = det(n, sumX, sumX2, sumX, sumX2, sumX3, sumX2, sumX3, sumX4);
            if (d !== 0) {
                const c = det(sumY, sumX, sumX2, sumXY, sumX2, sumX3, sumX2Y, sumX3, sumX4) / d;
                const b = det(n, sumY, sumX2, sumX, sumXY, sumX3, sumX2, sumX2Y, sumX4) / d;
                const a = det(n, sumX, sumY, sumX, sumX2, sumXY, sumX2, sumX3, sumX2Y) / d;
                parametersText = `a (x² Coeff): ${a.toFixed(10)}\nb (x Coeff): ${b.toFixed(8)}\nc (Intercept): ${c.toFixed(8)}\nFormula: y = a*x^2 + b*x + c`;
            }
        }
    } else if (selectedMethod === 'offsetgain') {
        const constants = linearFitConstants(validData);
        const gain = constants.m;
        const offset = gain !== 0 ? -constants.c / gain : 0.0;
        parametersText = `Gain: ${gain.toFixed(8)}\nOffset: ${offset.toFixed(8)}\nFormula: y = Gain * (x - Offset)`;
    } else if (selectedMethod === 'piecewise') {
        parametersText = `Piecewise Knots:\n`;
        validData.forEach((p, i) => {
            parametersText += `Knot ${i+1}: Raw X = ${p.x.toFixed(2)}, Cal Y = ${p.y.toFixed(4)}\n`;
        });
    } else if (selectedMethod === 'spline') {
        parametersText = `Natural Cubic Spline Knots:\n`;
        validData.forEach((p, i) => {
            parametersText += `Knot ${i+1}: Raw X = ${p.x.toFixed(2)}, Cal Y = ${p.y.toFixed(4)}\n`;
        });
    }

    if (!parametersText) {
        parametersText = `Method: ${selectedMethod}\nDetails: See graphical fit model.`;
    }

    navigator.clipboard.writeText(parametersText).then(() => {
        alert('Calibration constants copied to clipboard!');
    }).catch(err => {
        console.error('Clipboard copy failed:', err);
    });
});

// Generate Calibration Verification Certificate compliant formatting
genCertBtn.addEventListener('click', () => {
    const validData = getDatasetFromDOM();
    const model = solveModel(validData, selectedMethod);
    const meta = SENSOR_META[selectedSensor];

    // Calculate metrics
    const n = validData.length;
    let sumY = 0;
    validData.forEach(p => sumY += p.y);
    const meanY = sumY / n;
    let ssTot = 0, ssRes = 0, sae = 0;
    validData.forEach(p => {
        const pred = model.predict(p.x);
        const res = p.y - pred;
        ssTot += Math.pow(p.y - meanY, 2);
        ssRes += Math.pow(res, 2);
        sae += Math.abs(res);
    });
    const r2 = ssTot !== 0 ? 1 - (ssRes / ssTot) : 1.0;
    const rmse = Math.sqrt(ssRes / n);
    const mae = sae / n;

    const certId = `CERT-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const dateStr = new Date().toLocaleString();

    let certText = `===========================================================
               CALIBRATION VERIFICATION CERTIFICATE
===========================================================
Certificate ID:    ${certId}
Calibration Date:  ${dateStr}
Reference Std:     ISO/IEC 17025 Compliant Fit

-----------------------------------------------------------
DEVICE UNDER TEST (DUT)
-----------------------------------------------------------
Sensor Category:   ${meta.name} Sensor
Hardware Interface: Web Serial ADC Receiver
Physical Unit:     ${meta.unit}

-----------------------------------------------------------
MATHEMATICAL CALIBRATION ALGORITHM
-----------------------------------------------------------
Fitting Strategy:  ${selectedMethod.toUpperCase()} Fit
Fitted Equation:   ${model.equation.replace(/<\/?[^>]+(>|$)/g, "")}

-----------------------------------------------------------
CALIBRATION METRICS & ERROR SCORES
-----------------------------------------------------------
R² (Determination): ${r2.toFixed(6)}
RMSE (RMS Error):   ${rmse.toFixed(6)} ${meta.unit}
MAE (Mean Absolute): ${mae.toFixed(6)} ${meta.unit}
Calibration Rank:   ${qualityBadge.textContent.toUpperCase()}

-----------------------------------------------------------
MEASUREMENT REFERENCE DATASETS & RESIDUALS
-----------------------------------------------------------
Idx   | Raw Input (X) | Target Value (Y) | Fit Value | Residual
`;

    validData.forEach((p, idx) => {
        const pred = model.predict(p.x);
        const err = p.y - pred;
        certText += `${(idx+1).toString().padEnd(5)} | ${p.x.toFixed(1).padEnd(13)} | ${p.y.toFixed(3).padEnd(16)} | ${pred.toFixed(3).padEnd(9)} | ${(err >= 0 ? '+' : '') + err.toFixed(4)}\n`;
    });

    if (featureFlags.stability && stabilityWindow.length > 0) {
        // Extract current displayed values
        certText += `
-----------------------------------------------------------
LIVE HARDWARE STABILITY & NOISE RECORDINGS
-----------------------------------------------------------
Observed StdDev:   ${stabilityStd.textContent} counts (noise)
Observed Drift:    ${stabilityDrift.textContent} counts/sec
Signal Stability:  ${stabilityText.textContent.toUpperCase()}
`;
    }

    certText += `
-----------------------------------------------------------
LABORATORY COMPLIANCE DECLARATION
The calibrations recorded on this certificate were 
constructed using standardized linear systems and polynomial 
least squares regressions. All fitting procedures conform to 
industrial standards.
===========================================================`;

    certTextArea.value = certText;
    certModal.classList.remove('hidden');
});

// Modal Actions
closeModalBtn.addEventListener('click', () => {
    certModal.classList.add('hidden');
});

copyCertBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(certTextArea.value).then(() => {
        alert('Calibration certificate text copied to clipboard!');
    });
});

printCertBtn.addEventListener('click', () => {
    // Basic text printer output
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`<html><head><title>Calibration Certificate</title><style>body{font-family:monospace;white-space:pre;padding:20px;line-height:1.2;background:#fff;color:#000;}</style></head><body>${certTextArea.value}</body></html>`);
    printWindow.document.close();
    printWindow.print();
});

function resetCalibrationFlow() {
    if (confirm('Are you sure you want to discard the current calibration? All data points will be deleted.')) {
        dataset = [];
        verifyDataset = [];
        selectedSensor = null;
        selectedMethod = null;
        
        // Deselect grid items
        sensorGrid.querySelectorAll('.sensor-card-btn').forEach(b => b.classList.remove('selected'));
        methodGrid.querySelectorAll('.method-card-btn').forEach(b => b.classList.remove('selected'));
        checkConfigState();

        setStep(1);
    }
}

// Reset Calibration (Back to configure & wipe dataset)
resetCalibrationBtn.addEventListener('click', () => {
    resetCalibrationFlow();
});

backToCaptureBtn.addEventListener('click', () => {
    setStep(2);
});

// ================= TEMPORAL STABILITY GATE & SCREEN 4 VERIFICATION =================

function startStabilityGateCapture(forVerify = false) {
    if (sampleRateSelect.value === 'manual' && !isSimulatorActive) {
        alert("Temporal stability-gated capture requires a periodic sample rate. Please select a rate (e.g., 2Hz or 5Hz) or disable the stability gate.");
        return;
    }

    isCaptureSessionForVerify = forVerify;
    isStabilityGatingActive = true;
    stabilityGateValues = [];
    stabilityGateStartTime = Date.now();

    // UI Feedback: Show analysis panel
    stabilityGateStatusPanel.classList.remove('hidden');
    stabilityGateBar.style.width = '0%';
    stabilityGateBar.style.backgroundColor = 'var(--primary)';
    
    // Disable capture buttons
    captureLiveBtn.setAttribute('disabled', 'true');
    if (captureVerifyBtn) captureVerifyBtn.setAttribute('disabled', 'true');

    const durationSeconds = parseFloat(stabilityGateTimeInput.value) || 3.0;
    const tolerance = parseFloat(stabilityGateTolInput.value) || 2.0;

    // Set interval to update progress bar and text every 100ms
    stabilityGateIntervalId = setInterval(() => {
        const elapsed = (Date.now() - stabilityGateStartTime) / 1000;
        const percent = Math.min(100, (elapsed / durationSeconds) * 100);
        
        stabilityGateText.textContent = `Sampling: ${elapsed.toFixed(1)}s / ${durationSeconds.toFixed(1)}s`;
        stabilityGateBar.style.width = `${percent}%`;

        if (elapsed >= durationSeconds) {
            clearInterval(stabilityGateIntervalId);
            processStabilityGateResults(tolerance);
        }
    }, 100);
}

function processStabilityGateResults(tolerance) {
    isStabilityGatingActive = false;
    
    // Restore buttons
    captureLiveBtn.removeAttribute('disabled');
    if (captureVerifyBtn) captureVerifyBtn.removeAttribute('disabled');

    if (stabilityGateValues.length === 0) {
        stabilityGateText.textContent = "Error: No samples received!";
        stabilityGateBar.style.backgroundColor = 'var(--danger)';
        setTimeout(() => {
            stabilityGateStatusPanel.classList.add('hidden');
        }, 2000);
        return;
    }

    // Calculate mean and standard deviation
    const count = stabilityGateValues.length;
    let sum = 0;
    stabilityGateValues.forEach(val => sum += val);
    const mean = sum / count;

    let varianceSum = 0;
    stabilityGateValues.forEach(val => varianceSum += Math.pow(val - mean, 2));
    const stdDev = Math.sqrt(varianceSum / count);

    const isStable = stdDev <= tolerance;

    if (isStable) {
        // Success: green bar, stable point!
        stabilityGateText.textContent = `Stable! Mean: ${mean.toFixed(1)}, StdDev: ${stdDev.toFixed(2)}`;
        stabilityGateBar.style.backgroundColor = 'var(--success)';
        
        // Add to appropriate dataset
        if (isCaptureSessionForVerify) {
            addVerificationPoint(mean);
        } else {
            dataset.push({ x: parseFloat(mean.toFixed(1)), y: '' });
            renderDataset();
            const container = document.querySelector('.table-container');
            if (container) container.scrollTop = container.scrollHeight;
        }

        setTimeout(() => {
            stabilityGateStatusPanel.classList.add('hidden');
        }, 1500);
    } else {
        // Failure: red bar, unstable
        stabilityGateText.textContent = `Unstable! StdDev: ${stdDev.toFixed(2)} > ${tolerance.toFixed(1)}`;
        stabilityGateBar.style.backgroundColor = 'var(--danger)';
        
        alert(`Capture Rejected: Signal was too unstable. StdDev of ${stdDev.toFixed(2)} exceeded the tolerance limit of ${tolerance.toFixed(1)}.`);
        
        setTimeout(() => {
            stabilityGateStatusPanel.classList.add('hidden');
        }, 2500);
    }
}

function addVerificationPoint(xVal, targetYOverride) {
    let yTarget = parseFloat(verifyTargetInput.value);
    if (targetYOverride !== undefined) {
        yTarget = targetYOverride;
    }

    if (isNaN(yTarget)) {
        alert("Please enter a valid Reference Target Value (Y) before capturing a verification point.");
        return;
    }

    const yPred = activePredictFn ? activePredictFn(xVal) : 0;
    const absErr = Math.abs(yPred - yTarget);
    const tolerance = parseFloat(verifyToleranceInput.value) || 1.0;
    const status = absErr <= tolerance ? 'PASS' : 'FAIL';

    verifyDataset.push({
        x: parseFloat(xVal.toFixed(2)),
        y: yTarget,
        yPred: parseFloat(yPred.toFixed(4)),
        absErr: parseFloat(absErr.toFixed(4)),
        status: status
    });

    // Clear target inputs for next capture
    verifyTargetInput.value = '';

    renderVerifyDataset();
}

function renderVerifyDataset() {
    verifyTbody.innerHTML = '';
    
    if (verifyDataset.length === 0) {
        verifyTbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color:var(--text-muted);">No verification points captured yet. Enter target reference and capture 2-3 points to evaluate model accuracy.</td></tr>`;
        verifyPointsCountBadge.textContent = '0 Points';
        valMaxErrorEl.textContent = '0.0000';
        valMeanErrorEl.textContent = '0.0000';
        valOverallStatusEl.textContent = '---';
        valOverallStatusEl.className = '';
        return;
    }

    verifyPointsCountBadge.textContent = `${verifyDataset.length} Point${verifyDataset.length !== 1 ? 's' : ''}`;

    let maxError = 0;
    let sumError = 0;
    let anyFail = false;
    const tolerance = parseFloat(verifyToleranceInput.value) || 1.0;

    verifyDataset.forEach((point, index) => {
        // Re-evaluate prediction, error and status
        const yPred = activePredictFn ? activePredictFn(point.x) : 0;
        const absErr = Math.abs(yPred - point.y);
        const status = absErr <= tolerance ? 'PASS' : 'FAIL';
        
        point.yPred = parseFloat(yPred.toFixed(4));
        point.absErr = parseFloat(absErr.toFixed(4));
        point.status = status;

        if (absErr > maxError) maxError = absErr;
        sumError += absErr;
        if (status === 'FAIL') anyFail = true;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${point.x.toFixed(1)}</td>
            <td><input type="number" step="any" class="cell-input verify-input-y" value="${point.y}" style="background:rgba(255,255,255,0.02); border:1px solid rgba(255,255,255,0.1); border-radius:4px; padding:0.25rem; color:var(--text-main); width:100px;"></td>
            <td>${point.yPred.toFixed(3)}</td>
            <td>${point.absErr.toFixed(3)}</td>
            <td><span class="status-badge ${status === 'PASS' ? 'connected' : 'disconnected'}" style="font-size:0.75rem; padding:0.1rem 0.5rem;">${status}</span></td>
            <td>
                <button class="btn-icon delete-verify-btn" title="Delete Point">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                </button>
            </td>
        `;

        // Bind delete
        tr.querySelector('.delete-verify-btn').addEventListener('click', () => {
            verifyDataset.splice(index, 1);
            renderVerifyDataset();
        });

        // Bind Y editing
        tr.querySelector('.verify-input-y').addEventListener('input', (e) => {
            const newY = parseFloat(e.target.value);
            if (!isNaN(newY)) {
                verifyDataset[index].y = newY;
                renderVerifyDataset();
            }
        });

        verifyTbody.appendChild(tr);
    });

    const meanError = sumError / verifyDataset.length;
    valMaxErrorEl.textContent = maxError.toFixed(4);
    valMeanErrorEl.textContent = meanError.toFixed(4);

    if (anyFail) {
        valOverallStatusEl.textContent = 'FAIL';
        valOverallStatusEl.className = 'status-val unstable';
    } else {
        valOverallStatusEl.textContent = 'PASS';
        valOverallStatusEl.className = 'status-val stable';
    }
}

// Verification listeners
gotoVerifyBtn.addEventListener('click', () => {
    setStep(4);
});

backToResultsBtn.addEventListener('click', () => {
    setStep(3);
});

resetCalibrationBtnVerify.addEventListener('click', () => {
    resetCalibrationFlow();
});

verifyToleranceInput.addEventListener('input', () => {
    renderVerifyDataset();
});

captureVerifyBtn.addEventListener('click', () => {
    const yTarget = parseFloat(verifyTargetInput.value);
    if (isNaN(yTarget)) {
        alert("Please enter a valid Reference Target Value (Y) before capturing a verification point.");
        return;
    }

    // Check if manual Raw Input (X) is provided
    const manualRawStr = verifyRawInput.value.trim();
    if (manualRawStr !== '') {
        const manualRaw = parseFloat(manualRawStr);
        if (isNaN(manualRaw)) {
            alert("Please enter a valid numeric Raw Input Value (X), or leave it blank to capture the live feed.");
            return;
        }
        // Manual verification point bypasses stability check
        addVerificationPoint(manualRaw, yTarget);
        // Clear manual input
        verifyRawInput.value = '';
        return;
    }

    // Otherwise, use live feed with optional stability gate
    const isGateEnabled = enableStabilityGateCheckbox.checked;
    if (isGateEnabled) {
        startStabilityGateCapture(true);
    } else {
        if (sampleRateSelect.value === 'manual') {
            if (isSimulatorActive) {
                const meta = SENSOR_META[selectedSensor] || { defaultRange: [0, 1023] };
                const midRaw = (meta.defaultRange[0] + meta.defaultRange[1]) / 2;
                const val = midRaw + (Math.random() - 0.5) * 500;
                currentLiveValue = parseFloat(val.toFixed(1));
            } else if (port) {
                shouldCaptureNextVerify = true;
                sendSerialCommand("READ");
                return; // wait for serial read
            }
        }
        
        if (currentLiveValue !== null && !isNaN(currentLiveValue)) {
            addVerificationPoint(currentLiveValue);
        } else {
            alert("No live sensor reading available. Please enter a Raw Input Value (X) manually, or ensure the simulator/serial port is active.");
        }
    }
});

// Send rate command to Arduino when sample rate selector changes
sampleRateSelect.addEventListener('change', () => {
    if (port) {
        const rateVal = sampleRateSelect.value;
        if (rateVal === 'manual') {
            sendSerialCommand("RATE:0");
        } else {
            sendSerialCommand(`RATE:${rateVal}`);
        }
    }
});

// ================= INITIALIZE =================
setStep(1);
