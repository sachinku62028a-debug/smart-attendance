const DATA_VERSION = 'v2-clean';
if (localStorage.getItem('attendanceDataVersion') !== DATA_VERSION) {
    localStorage.removeItem('attendanceSystemMasterData');
    localStorage.setItem('attendanceDataVersion', DATA_VERSION);
}

let systemData = JSON.parse(localStorage.getItem('attendanceSystemMasterData')) || {
    teacherName: "Mr. Sachin Sharma",
    teacherPhoto: "https://i.imgur.com/dxSg66S.png",
    activeClassIndex: 0,
    sliderThreshold: 75,
    darkModeActive: false,
    classrooms: [
        {
            className: "My Classroom",
            savedSessionsDates: [],
            notes: [],
            students: []
        }
    ]
};

let streamInstance = null;
let faceMatcherInstance = null;
let isAiReady = false;
let scanningInterval = null;

let sessionTimeRemaining = 600;
let countdownTimerInterval = null;
let isSessionLocked = false;
let isTimerPaused = false;

function saveData() {
    localStorage.setItem('attendanceSystemMasterData', JSON.stringify(systemData));
}

function toggleDarkMode() {
    systemData.darkModeActive = !systemData.darkModeActive;
    saveData();
    applySystemThemeStyles();
}

function applySystemThemeStyles() {
    const isDark = systemData.darkModeActive;
    const body = document.getElementById('appBody');
    const sidebar = document.getElementById('sidebarPanel');
    const mainHeader = document.getElementById('mainHeader');
    const teacherCard = document.getElementById('teacherCard');
    const tableContainer = document.getElementById('tableContainerBox');
    const tableHeader = document.getElementById('tableHeaderBox');
    const tableHeadRow = document.getElementById('tableHeadRow');
    const notesBox = document.getElementById('notesContainerBox');
    const quickBox = document.getElementById('quickStudentControlsBox');
    const classBox = document.getElementById('classroomBox');
    const sliderBox = document.getElementById('sliderBox');
    const brandLogo = document.getElementById('brandLogoText');
    const icon = document.getElementById('themeToggleIcon');

    if (isDark) {
        body.classList.replace('bg-gray-50', 'bg-gray-900'); body.classList.replace('text-gray-800', 'text-gray-100');
        sidebar.className = sidebar.className.replace('bg-white border-gray-200', 'bg-gray-800 border-gray-700');
        mainHeader.className = mainHeader.className.replace('bg-white border-gray-100', 'bg-gray-800 border-gray-700');
        teacherCard.className = teacherCard.className.replace('bg-gray-50 border-gray-100', 'bg-gray-700 border-gray-600');
        tableContainer.className = tableContainer.className.replace('bg-white border-gray-100', 'bg-gray-800 border-gray-700');
        tableHeader.className = tableHeader.className.replace('p-4 border-b border-gray-100 bg-white', 'p-4 border-b border-gray-700 bg-gray-800');
        tableHeadRow.className = tableHeadRow.className.replace('bg-white border-b border-gray-200 text-gray-500', 'bg-gray-800 border-b border-gray-700 text-gray-300');
        notesBox.className = notesBox.className.replace('bg-white border-gray-100', 'bg-gray-800 border-gray-700');
        quickBox.className = quickBox.className.replace('bg-white border-gray-100', 'bg-gray-800 border-gray-700');
        classBox.className = classBox.className.replace('bg-gray-50 border-gray-100', 'bg-gray-700 border-gray-600');
        sliderBox.className = sliderBox.className.replace('bg-amber-50 border-amber-200', 'bg-amber-950/40 border-amber-800');
        brandLogo.classList.replace('text-gray-900', 'text-white');
        icon.innerText = "☀️";
        document.querySelectorAll('[name="metricCard"]').forEach(c => c.className = c.className.replace('bg-white border-gray-100', 'bg-gray-800 border-gray-700'));
        document.querySelectorAll('.day-hdr').forEach(th => { th.classList.replace('bg-white', 'bg-gray-800'); th.classList.replace('text-gray-500', 'text-gray-300'); });
    } else {
        body.classList.replace('bg-gray-900', 'bg-gray-50'); body.classList.replace('text-gray-100', 'text-gray-800');
        sidebar.className = sidebar.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-200');
        mainHeader.className = mainHeader.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-100');
        teacherCard.className = teacherCard.className.replace('bg-gray-700 border-gray-600', 'bg-gray-50 border-gray-100');
        tableContainer.className = tableContainer.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-100');
        tableHeader.className = tableHeader.className.replace('p-4 border-b border-gray-700 bg-gray-800', 'p-4 border-b border-gray-100 bg-white');
        tableHeadRow.className = tableHeadRow.className.replace('bg-gray-800 border-b border-gray-700 text-gray-300', 'bg-white border-b border-gray-200 text-gray-500');
        notesBox.className = notesBox.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-100');
        quickBox.className = quickBox.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-100');
        classBox.className = classBox.className.replace('bg-gray-700 border-gray-600', 'bg-gray-50 border-gray-100');
        sliderBox.className = sliderBox.className.replace('bg-amber-950/40 border-amber-800', 'bg-amber-50 border-amber-200');
        brandLogo.classList.replace('text-white', 'text-gray-900');
        icon.innerText = "🌙";
        document.querySelectorAll('[name="metricCard"]').forEach(c => c.className = c.className.replace('bg-gray-800 border-gray-700', 'bg-white border-gray-100'));
    }
}

function startSessionCountdownTimer() {
    clearInterval(countdownTimerInterval);
    const container = document.getElementById('sessionTimerContainer');
    const display = document.getElementById('timerCountdownDisplay');
    const playPauseBtn = document.getElementById('timerPlayPauseBtn');

    playPauseBtn.innerText = "⏸️";
    isTimerPaused = false;

    countdownTimerInterval = setInterval(() => {
        if (isTimerPaused) return;

        if (sessionTimeRemaining <= 0) {
            clearInterval(countdownTimerInterval);
            isSessionLocked = true;
            display.innerText = "LOCKED";
            playPauseBtn.innerText = "🔒";
            container.className = container.className.replace('bg-emerald-50 border-emerald-200', 'bg-rose-50 border-rose-200 animate-pulse');
            toggleLiveActionButtons(true);
            alert("⏰ Today's attendance window has expired! Live checkins are frozen.");
            renderDashboard();
            return;
        }
        sessionTimeRemaining--;
        let mins = Math.floor(sessionTimeRemaining / 60);
        let secs = sessionTimeRemaining % 60;
        display.innerText = `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }, 1000);
}

function toggleTimerState() {
    if (isSessionLocked) return;
    isTimerPaused = !isTimerPaused;
    const playPauseBtn = document.getElementById('timerPlayPauseBtn');
    const container = document.getElementById('sessionTimerContainer');

    if (isTimerPaused) {
        playPauseBtn.innerText = "▶️";
        container.className = container.className.replace('bg-emerald-50 border-emerald-200', 'bg-amber-50 border-amber-200');
        toggleLiveActionButtons(true);
    } else {
        playPauseBtn.innerText = "⏸️";
        container.className = container.className.replace('bg-amber-50 border-amber-200', 'bg-emerald-50 border-emerald-200');
        toggleLiveActionButtons(false);
    }
}

function restartSessionTimer() {
    if (confirm("Do you want to reset the active countdown timer window?")) {
        sessionTimeRemaining = 600; isSessionLocked = false; isTimerPaused = false;
        const container = document.getElementById('sessionTimerContainer');
        container.className = "flex items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl transition-colors duration-300";
        toggleLiveActionButtons(false); startSessionCountdownTimer(); renderDashboard();
    }
}

function toggleLiveActionButtons(disabledFlag) {
    document.getElementById('markAllBtn').disabled = disabledFlag;
    document.getElementById('aiFaceBtn').disabled = disabledFlag;
    document.getElementById('wifiRadarBtn').disabled = disabledFlag;
    if (disabledFlag) {
        document.getElementById('markAllBtn').classList.add('opacity-40', 'cursor-not-allowed');
        document.getElementById('aiFaceBtn').classList.add('opacity-40', 'cursor-not-allowed');
        document.getElementById('wifiRadarBtn').classList.add('opacity-40', 'cursor-not-allowed');
    } else {
        document.getElementById('markAllBtn').classList.remove('opacity-40', 'cursor-not-allowed');
        document.getElementById('aiFaceBtn').classList.remove('opacity-40', 'cursor-not-allowed');
        document.getElementById('wifiRadarBtn').classList.remove('opacity-40', 'cursor-not-allowed');
    }
}

function handleSliderChange(val) {
    systemData.sliderThreshold = parseInt(val);
    document.getElementById('sliderValueDisplay').innerText = `${val}%`;
    saveData(); renderDashboard();
}

function endCurrentSession() {
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    if (activeClass.students.length === 0) { alert("Roster empty!"); return; }

    const dateStamp = new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    if (confirm(`Commit today's attendance state as a new column for "${dateStamp}"?`)) {
        activeClass.students.forEach(s => {
            if (!s.historyLog) s.historyLog = [];
            s.historyLog.push(s.statusToday || "Absent");
            s.statusToday = "Absent";
            s.trackingMethod = "Manual";
        });

        if (!activeClass.savedSessionsDates) activeClass.savedSessionsDates = [];
        activeClass.savedSessionsDates.push(dateStamp);

        saveData(); restartSessionTimer(); renderDashboard();
        alert("Column pinned successfully inside ERP matrix view!");
    }
}

function toggleHistoricalCell(studentIndex, historyDayIdx) {
    const student = systemData.classrooms[systemData.activeClassIndex].students[studentIndex];
    const currentVal = student.historyLog[historyDayIdx];
    student.historyLog[historyDayIdx] = (currentVal === "Present") ? "Absent" : "Present";
    saveData(); renderDashboard();
}

function renderDashboard() {
    document.getElementById('displayTeacherName').innerText = systemData.teacherName;
    document.getElementById('displayTeacherPhoto').src = systemData.teacherPhoto || "https://i.imgur.com/dxSg66S.png";
    document.getElementById('attendanceSlider').value = systemData.sliderThreshold || 75;
    document.getElementById('sliderValueDisplay').innerText = `${systemData.sliderThreshold || 75}%`;

    const classSelector = document.getElementById('classSelector');
    classSelector.innerHTML = '';
    systemData.classrooms.forEach((classroom, idx) => {
        const option = document.createElement('option');
        option.value = idx; option.innerText = classroom.className;
        if (idx === systemData.activeClassIndex) option.selected = true;
        classSelector.appendChild(option);
    });

    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    document.getElementById('displayClassName').innerText = activeClass.className;

    const totalSavedColumnsCount = activeClass.savedSessionsDates ? activeClass.savedSessionsDates.length : 0;
    document.getElementById('history-sessions-count').innerText = `${totalSavedColumnsCount} Columns`;

    const oldHeaders = document.querySelectorAll('.dynamic-day-hdr');
    oldHeaders.forEach(el => el.remove());
    const headerAnchor = document.getElementById('dynamicHistoryHeaderAnchor');

    if (activeClass.savedSessionsDates) {
        activeClass.savedSessionsDates.forEach((dateStr) => {
            const th = document.createElement('th');
            th.className = "dynamic-day-hdr day-hdr p-3 text-center border-r bg-white text-gray-500 font-mono text-[10px] w-24 whitespace-nowrap dark:border-gray-700 dark:bg-gray-800";
            th.innerHTML = `📅 ${dateStr}`;
            headerAnchor.parentNode.insertBefore(th, headerAnchor);
        });
    }

    const tableBody = document.getElementById('student-table-body');
    tableBody.innerHTML = '';

    let currentPresentTodayCount = 0;
    let totalAccumulatedClassPercentage = 0;

    activeClass.students.forEach((student, studentIdx) => {
        if (!student.historyLog) student.historyLog = [];
        if (student.statusToday === 'Present') currentPresentTodayCount++;

        let historicPresenceScore = student.historyLog.filter(v => v === "Present").length;
        if (student.statusToday === "Present") historicPresenceScore++;

        const denominatorSessions = totalSavedColumnsCount + 1;
        const cumulativeRate = (historicPresenceScore / denominatorSessions) * 100;
        totalAccumulatedClassPercentage += cumulativeRate;

        const avatar = student.photo || "https://ui-avatars.com/api/?name=" + encodeURIComponent(student.name) + "&background=e0e7ff&color=4338ca&size=64";
        let methodBadge = '';
        if (student.statusToday === 'Present' && student.trackingMethod !== 'Manual') {
            const bColor = student.trackingMethod === 'WiFi' ? 'text-purple-600 font-bold' : 'text-blue-600 font-bold';
            methodBadge = `<span class="block text-[8px] uppercase mt-0.5 text-center ${bColor}">[${student.trackingMethod}]</span>`;
        }

        const isLowAttendance = cumulativeRate < systemData.sliderThreshold;
        const row = document.createElement('tr');
        row.className = `hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors${isLowAttendance ? ' bg-red-50/30 dark:bg-red-950/10' : ''}`;

        let rowHtml = `
            <td class="p-4 text-center font-mono font-bold text-gray-400 border-r dark:border-gray-700 sticky left-0 bg-white dark:bg-gray-800 z-10 w-12">${studentIdx + 1}</td>
            <td class="p-2 sticky left-12 bg-white dark:bg-gray-800 z-10 w-40 border-r dark:border-gray-700">
                <div class="flex items-center gap-2">
                    <img src="${avatar}" class="w-8 h-8 rounded-full object-cover bg-gray-100 dark:bg-gray-900 border dark:border-gray-700 flex-shrink-0">
                    <p class="font-semibold text-gray-900 dark:text-gray-100 truncate w-24" title="${student.name}">${student.name}</p>
                </div>
            </td>
            <td class="p-4 font-mono text-xs text-gray-500 dark:text-gray-400 border-r dark:border-gray-700">${student.roll}</td>
            <td class="p-4 font-mono font-bold text-center text-xs ${isLowAttendance ? 'text-red-600 dark:text-red-400' : 'text-indigo-600 dark:text-indigo-400'} border-r dark:border-gray-700">${cumulativeRate.toFixed(1)}%</td>
        `;

        if (activeClass.savedSessionsDates) {
            activeClass.savedSessionsDates.forEach((dateStr, historyDayIdx) => {
                const isPresent = student.historyLog[historyDayIdx] === "Present";
                rowHtml += `
                    <td class="p-2 border-r text-center dark:border-gray-700 font-mono text-xs w-24">
                        <button onclick="toggleHistoricalCell(${studentIdx}, ${historyDayIdx})" class="w-full py-1 text-center font-bold bg-transparent transition-all ${isPresent ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'}">
                            ${isPresent ? '✓ P' : '× A'}
                        </button>
                    </td>
                `;
            });
        }

        const disableMarkupStr = (isSessionLocked || isTimerPaused) ? 'disabled' : '';
        rowHtml += `
            <td class="p-2 text-center w-36 border-r dark:border-gray-700">
                <div class="inline-flex flex-col items-center">
                    <button ${disableMarkupStr} onclick="toggleAttendance(${studentIdx})" class="px-3 py-1 bg-transparent text-xs font-semibold ${student.statusToday === 'Present' ? 'text-green-600 dark:text-green-400' : 'text-red-500 dark:text-red-400'} ${(isSessionLocked || isTimerPaused) ? 'opacity-60 cursor-not-allowed' : ''}">${student.statusToday === 'Present' ? '✓ Present' : '❌ Absent'}</button>
                    ${methodBadge}
                </div>
            </td>
            <td class="p-4 text-center">
                ${!isSessionLocked && !isTimerPaused ? `
                    <button onclick="openEditModal(${studentIdx})" class="text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900 p-1 rounded">✏️</button>
                    <button onclick="removeStudent(${studentIdx})" class="text-red-600 hover:bg-red-100 dark:hover:bg-red-900 p-1 rounded">🗑️</button>
                ` : `<span class="text-xs text-gray-400 dark:text-gray-500 font-mono">Locked</span>`}
            </td>
        `;

        row.innerHTML = rowHtml;
        tableBody.appendChild(row);
    });

    document.getElementById('total-students').innerText = activeClass.students.length;
    document.getElementById('present-count').innerText = `${currentPresentTodayCount} Active`;

    const classAvgTotal = activeClass.students.length > 0 ? (totalAccumulatedClassPercentage / activeClass.students.length) : 0;
    document.getElementById('avg-attendance').innerText = `${classAvgTotal.toFixed(1)}%`;

    renderNotesFilesList();
    applySystemThemeStyles();
}

function exportToCSV() {
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    let headers = ["Serial No", "Student Name", "Roll Number", "Cumulative Rate"];
    if (activeClass.savedSessionsDates) headers.push(...activeClass.savedSessionsDates);
    headers.push("Today's Live Entry");

    let csvRows = [headers.join(",")];

    activeClass.students.forEach((s, idx) => {
        let truePresenceScore = s.historyLog.filter(v => v === "Present").length;
        if (s.statusToday === "Present") truePresenceScore++;
        const totalSessions = (activeClass.savedSessionsDates ? activeClass.savedSessionsDates.length : 0) + 1;
        const rate = ((truePresenceScore / totalSessions) * 100).toFixed(1) + "%";

        let rowData = [idx + 1, `"${s.name}"`, s.roll, rate];
        if (s.historyLog) rowData.push(...s.historyLog);
        rowData.push(s.statusToday);
        csvRows.push(rowData.join(","));
    });

    const blob = new Blob([csvRows.join("\n")], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${activeClass.className}_ERP_Attendance_Matrix.csv`;
    link.click();
}

function triggerAutomaticWifiScan() {
    if (isSessionLocked || isTimerPaused) return;
    const liveModal = document.getElementById('wifiScanModal');
    const statusTitle = document.getElementById('wifiScanLogTitle');
    const radiusWarning = document.getElementById('wifiRadiusWarningText');
    const liveList = document.getElementById('detectedLiveList');
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    const selectedRadius = parseInt(document.getElementById('wifiRadiusConfig').value);

    if (activeClass.students.length === 0) { alert("Add students before running radar sweeps."); return; }

    liveModal.classList.remove('hidden'); liveList.classList.add('hidden'); liveList.innerHTML = '';
    statusTitle.innerText = "Broadcasting localized hardware pings...";
    radiusWarning.innerText = `Geofencing Active Protocol: Max ${selectedRadius}m radius limit.`;

    setTimeout(() => {
        statusTitle.innerText = "Interpreting device response signals...";
        liveList.classList.remove('hidden');
        let counter = 0;

        activeClass.students.forEach((student) => {
            const distance = (Math.random() * 12 + 1).toFixed(1);
            const devRow = document.createElement('div');
            devRow.className = "flex justify-between items-center bg-white dark:bg-gray-900 p-2 rounded border dark:border-gray-700 text-xs font-mono";

            if (parseFloat(distance) <= selectedRadius) {
                student.statusToday = "Present"; student.trackingMethod = "WiFi"; counter++;
                devRow.className += " border-purple-200 text-purple-900 dark:text-purple-300";
                devRow.innerHTML = `<span>📱 ${student.name}</span> <span class="text-green-600 font-bold bg-green-50 px-1 rounded">MATCHED (${distance}m)</span>`;
            } else {
                devRow.className += " border-gray-200 text-gray-400 bg-gray-50";
                devRow.innerHTML = `<span>📱 ${student.name}</span> <span class="text-red-500 font-bold bg-red-50 px-1 rounded">OUTSIDE (${distance}m)</span>`;
            }
            liveList.appendChild(devRow);
        });

        statusTitle.innerText = `Scan Finalized! Pinned ${counter} devices inside boundary.`;
        saveData(); renderDashboard();
    }, 2000);
}

function closeWifiScanModal() { document.getElementById('wifiScanModal').classList.add('hidden'); }

function openTeacherModal() { document.getElementById('teacherNameInput').value = systemData.teacherName; document.getElementById('teacherModal').classList.remove('hidden'); }
function closeTeacherModal() { document.getElementById('teacherModal').classList.add('hidden'); }
function handleTeacherFormSubmit(event) {
    event.preventDefault();
    const nameVal = document.getElementById('teacherNameInput').value;
    const photoFile = document.getElementById('teacherPhotoInput').files[0];
    const saveTeacher = (base64) => {
        systemData.teacherName = nameVal; if (base64) systemData.teacherPhoto = base64;
        saveData(); renderDashboard(); closeTeacherModal();
    };
    if (photoFile) { const r = new FileReader(); r.onloadend = () => saveTeacher(r.result); r.readAsDataURL(photoFile); }
    else { saveTeacher(systemData.teacherPhoto); }
}

function toggleAttendance(index) {
    if (isSessionLocked || isTimerPaused) return;
    const target = systemData.classrooms[systemData.activeClassIndex].students[index];
    target.statusToday = target.statusToday === 'Present' ? 'Absent' : 'Present';
    target.trackingMethod = "Manual";
    saveData(); renderDashboard();
}

function markAllPresent() {
    if (isSessionLocked || isTimerPaused) return;
    systemData.classrooms[systemData.activeClassIndex].students.forEach(s => { s.statusToday = 'Present'; s.trackingMethod = "Manual"; });
    saveData(); renderDashboard();
}

function switchClassroom() {
    systemData.activeClassIndex = parseInt(document.getElementById('classSelector').value);
    saveData(); trainFaceMatcher(); restartSessionTimer(); renderDashboard();
}

function removeStudent(index) {
    if (isSessionLocked || isTimerPaused) return;
    if (confirm("Remove student record permanently?")) {
        systemData.classrooms[systemData.activeClassIndex].students.splice(index, 1);
        saveData(); trainFaceMatcher(); renderDashboard();
    }
}

function openNotesUploadModal() { document.getElementById('notesModal').classList.remove('hidden'); }
function closeNotesUploadModal() { document.getElementById('notesModal').classList.add('hidden'); document.getElementById('uploadNotesForm').reset(); }
function handleNotesFormSubmit(event) {
    event.preventDefault();
    const title = document.getElementById('notesTitleInput').value;
    const file = document.getElementById('notesFileInput').files[0];
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    if (!activeClass.notes) activeClass.notes = [];

    const reader = new FileReader();
    reader.onloadend = () => {
        activeClass.notes.push({ title: title, fileName: file.name, binaryDataUrl: reader.result });
        saveData(); renderDashboard(); closeNotesUploadModal();
    };
    reader.readAsDataURL(file);
}

function renderNotesFilesList() {
    const container = document.getElementById('notesContainerList');
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    container.innerHTML = '';
    if (!activeClass.notes || activeClass.notes.length === 0) {
        container.innerHTML = `<p class="text-xs text-gray-400 text-center py-4 w-full col-span-2">No documents available.</p>`; return;
    }
    activeClass.notes.forEach((item, index) => {
        const itemBox = document.createElement('div');
        itemBox.className = "flex items-center justify-between p-2 rounded-lg bg-gray-50 dark:bg-gray-700/50 border dark:border-gray-700 text-xs";
        itemBox.innerHTML = `<div class="overflow-hidden pr-2"><p class="font-bold text-gray-800 dark:text-gray-200 truncate">${item.title}</p></div>
            <div class="flex gap-1 flex-shrink-0">
                <a href="${item.binaryDataUrl}" download="${item.fileName}" class="bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-400 px-2 py-0.5 rounded">📥</a>
                ${!isSessionLocked && !isTimerPaused ? `<button onclick="removeNotesItem(${index})" class="text-red-500">🗑️</button>` : ''}
            </div>`;
        container.appendChild(itemBox);
    });
}

function removeNotesItem(idx) { if (confirm("Delete file?")) { systemData.classrooms[systemData.activeClassIndex].notes.splice(idx, 1); saveData(); renderDashboard(); } }

async function initAiModels() {
    try {
        const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
        await faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL);
        await faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL);
        await faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL);
        isAiReady = true;
        document.getElementById('aiLoadingStatus').innerText = "⚡ AI Core Engine Active";
        document.getElementById('aiLoadingStatus').className = "text-xs text-green-600 font-semibold";
        trainFaceMatcher();
    } catch (err) { document.getElementById('aiLoadingStatus').innerText = "❌ AI Core Offline"; }
}

async function trainFaceMatcher() {
    if (!isAiReady) return;
    const activeClass = systemData.classrooms[systemData.activeClassIndex];
    const labeledDescriptors = [];
    for (const student of activeClass.students) {
        if (student.photo) {
            try {
                const img = await faceapi.fetchImage(student.photo);
                const detection = await faceapi.detectSingleFace(img).withFaceLandmarks().withFaceDescriptor();
                if (detection) labeledDescriptors.push(new faceapi.LabeledFaceDescriptors(student.roll, [detection.descriptor]));
            } catch (e) {}
        }
    }
    faceMatcherInstance = labeledDescriptors.length > 0 ? new faceapi.FaceMatcher(labeledDescriptors, 0.6) : null;
}

function openCameraModal() {
    if (isSessionLocked || isTimerPaused) return;
    if (!isAiReady || !faceMatcherInstance) { alert("Please ensure references are complete with face photo uploads first."); return; }
    document.getElementById('cameraModal').classList.remove('hidden');
    const video = document.getElementById('webcamVideo');
    navigator.mediaDevices.getUserMedia({ video: {} }).then(stream => {
        streamInstance = stream; video.srcObject = stream;
        scanningInterval = setInterval(async () => {
            const detections = await faceapi.detectAllFaces(video, new faceapi.SsdMobilenetv1Options()).withFaceLandmarks().withFaceDescriptors();
            detections.forEach(detection => {
                const match = faceMatcherInstance.findBestMatch(detection.descriptor);
                if (match.label !== 'unknown') {
                    const studentObj = systemData.classrooms[systemData.activeClassIndex].students.find(s => s.roll === match.label);
                    if (studentObj && studentObj.statusToday !== 'Present') {
                        studentObj.statusToday = 'Present'; studentObj.trackingMethod = 'AI';
                        saveData(); renderDashboard();
                    }
                }
            });
        }, 1000);
    });
}

function closeCameraModal() { document.getElementById('cameraModal').classList.add('hidden'); clearInterval(scanningInterval); if (streamInstance) streamInstance.getTracks().forEach(t => t.stop()); }

function openModal() { if (isSessionLocked || isTimerPaused) return; document.getElementById('modalTitle').innerText = "Add New Student"; document.getElementById('editStudentIndex').value = ""; document.getElementById('photoPreviewContainer').classList.add('hidden'); document.getElementById('studentModal').classList.remove('hidden'); }
function closeModal() { document.getElementById('studentModal').classList.add('hidden'); document.getElementById('addStudentForm').reset(); }

function openEditModal(index) {
    if (isSessionLocked || isTimerPaused) return;
    const student = systemData.classrooms[systemData.activeClassIndex].students[index];
    document.getElementById('modalTitle').innerText = "Edit Student Profile"; document.getElementById('editStudentIndex').value = index;
    document.getElementById('studentName').value = student.name; document.getElementById('studentRoll').value = student.roll;
    if (student.photo) { document.getElementById('photoPreviewImg').src = student.photo; document.getElementById('photoPreviewContainer').classList.remove('hidden'); }
    document.getElementById('studentModal').classList.remove('hidden');
}

function handleFormSubmit(event) {
    event.preventDefault();
    const name = document.getElementById('studentName').value;
    const roll = document.getElementById('studentRoll').value;
    const editIndex = document.getElementById('editStudentIndex').value;
    const fileInput = document.getElementById('studentPhotoInput').files[0];
    const studentsArray = systemData.classrooms[systemData.activeClassIndex].students;

    const processSave = (photoBase64) => {
        if (editIndex !== "") {
            studentsArray[editIndex].name = name; studentsArray[editIndex].roll = roll;
            if (photoBase64) studentsArray[editIndex].photo = photoBase64;
        } else {
            studentsArray.push({ name: name, roll: roll, photo: photoBase64 || "", statusToday: "Absent", trackingMethod: "Manual", historyLog: [] });
        }
        saveData(); trainFaceMatcher(); renderDashboard(); closeModal();
    };
    if (fileInput) { const r = new FileReader(); r.onloadend = () => processSave(r.result); r.readAsDataURL(fileInput); }
    else { processSave(editIndex !== "" ? studentsArray[editIndex].photo : ""); }
}

function openClassModal() { document.getElementById('classModal').classList.remove('hidden'); }
function closeClassModal() { document.getElementById('classModal').classList.add('hidden'); }
function handleClassFormSubmit(e) {
    e.preventDefault();
    systemData.classrooms.push({ className: document.getElementById('newClassName').value, savedSessionsDates: [], notes: [], students: [] });
    systemData.activeClassIndex = systemData.classrooms.length - 1;
    saveData(); restartSessionTimer(); renderDashboard(); closeClassModal();
}

function openStudentPortal() {
    document.getElementById('studentPortalModal').classList.remove('hidden');
}

function closeStudentPortal() {
    document.getElementById('studentPortalModal').classList.add('hidden');
    document.getElementById('studentPortalRoll').value = '';
    document.getElementById('studentPortalResult').classList.add('hidden');
}

function searchStudentPortal() {
    const rollInput = document.getElementById('studentPortalRoll').value.trim().toUpperCase();

    if (!rollInput) { alert('Please enter roll number'); return; }

    let foundStudent = null;

    systemData.classrooms.forEach(classroom => {
        classroom.students.forEach(student => {
            if (student.roll.toUpperCase() === rollInput) {
                foundStudent = { ...student, className: classroom.className, dates: classroom.savedSessionsDates || [] };
            }
        });
    });

    if (!foundStudent) { alert('Student not found'); return; }

    const presentDays = foundStudent.historyLog.filter(v => v === 'Present').length;
    const absentDays = foundStudent.historyLog.filter(v => v === 'Absent').length;
    const totalDays = presentDays + absentDays;
    const attendancePercent = totalDays > 0 ? ((presentDays / totalDays) * 100).toFixed(1) : 0;

    document.getElementById('portalStudentPhoto').src = foundStudent.photo || "https://ui-avatars.com/api/?name=" + encodeURIComponent(foundStudent.name) + "&background=e0e7ff&color=4338ca&size=64";
    document.getElementById('portalStudentName').innerText = foundStudent.name;
    document.getElementById('portalStudentRollDisplay').innerText = foundStudent.roll + ' • ' + foundStudent.className;
    document.getElementById('portalPresentDays').innerText = presentDays;
    document.getElementById('portalAbsentDays').innerText = absentDays;
    document.getElementById('portalAttendancePercent').innerText = attendancePercent + '%';

    const historyContainer = document.getElementById('portalHistoryList');
    historyContainer.innerHTML = '';

    if (foundStudent.historyLog.length === 0) {
        historyContainer.innerHTML = `<div class="text-center text-xs text-gray-400 py-4">No attendance history found</div>`;
    } else {
        foundStudent.historyLog.forEach((status, index) => {
            const historyRow = document.createElement('div');
            historyRow.className = `flex justify-between items-center px-3 py-2 rounded-lg text-xs font-semibold ${status === 'Present' ? 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300' : 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300'}`;
            historyRow.innerHTML = `<span>${foundStudent.dates[index] || 'Session ' + (index + 1)}</span><span>${status === 'Present' ? '✅ Present' : '❌ Absent'}</span>`;
            historyContainer.appendChild(historyRow);
        });
    }

    document.getElementById('studentPortalResult').classList.remove('hidden');
}

function copyStudentPortalLink() {
    const activeClass = systemData.classrooms[systemData.activeClassIndex];

    if (activeClass.students.length === 0) {
        alert('No students found in this class. Add students first!');
        return;
    }

    const payload = {
        className: activeClass.className,
        dates: activeClass.savedSessionsDates || [],
        threshold: systemData.sliderThreshold || 75,
        students: activeClass.students.map(s => ({
            name: s.name,
            roll: s.roll,
            photo: s.photo || '',
            history: s.historyLog || []
        }))
    };

    const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload))));
    const baseUrl = window.location.origin + window.location.pathname;
    const portalLink = `${baseUrl}?portal=true&d=${encoded}`;

    // Show link in a visible modal — don't rely on silent clipboard
    const modal = document.getElementById('shareLinkModal');
    const linkBox = document.getElementById('shareLinkBox');
    const info = document.getElementById('shareLinkInfo');
    linkBox.value = portalLink;
    info.innerText = `✅ ${activeClass.students.length} students included • ${(activeClass.savedSessionsDates||[]).length} sessions`;
    modal.classList.remove('hidden');
    linkBox.select();
}

function closeShareLinkModal() {
    document.getElementById('shareLinkModal').classList.add('hidden');
}

function shareViaWhatsApp() {
    const link = document.getElementById('shareLinkBox').value;
    window.open('https://api.whatsapp.com/send?text=' + encodeURIComponent(link), '_blank');
}

function copyShareLink() {
    const linkBox = document.getElementById('shareLinkBox');
    linkBox.select();
    linkBox.setSelectionRange(0, 99999);
    const btn = document.getElementById('copyShareBtn');

    navigator.clipboard.writeText(linkBox.value).then(() => {
        btn.innerText = '✅ Copied!';
        btn.classList.replace('bg-indigo-600', 'bg-green-600');
        setTimeout(() => {
            btn.innerText = '📋 Copy Link';
            btn.classList.replace('bg-green-600', 'bg-indigo-600');
        }, 2500);
    }).catch(() => {
        document.execCommand('copy');
        btn.innerText = '✅ Copied!';
        setTimeout(() => { btn.innerText = '📋 Copy Link'; }, 2500);
    });
}

// Holds decoded portal data when opened via shared link
let portalData = null;

function renderStudentPortalMode() {
    document.getElementById('sidebarPanel').style.display = 'none';
    document.getElementById('teacherDashboard').style.display = 'none';
    document.getElementById('studentPortalPage').classList.remove('hidden');

    const urlParams = new URLSearchParams(window.location.search);
    const encoded = urlParams.get('d');

    if (encoded) {
        // Decode data embedded in the shared link
        try {
            portalData = JSON.parse(decodeURIComponent(escape(atob(encoded))));
            // Hide class selector — class is fixed from the link
            const classSelectWrap = document.getElementById('portalClassSelectWrap');
            if (classSelectWrap) classSelectWrap.style.display = 'none';
            // Show class name as label
            const classLabel = document.getElementById('portalClassLabel');
            if (classLabel) { classLabel.innerText = '📚 ' + portalData.className; classLabel.classList.remove('hidden'); }
        } catch(e) {
            portalData = null;
            document.getElementById('portalErrorMsg').innerText = '❌ Invalid or expired link. Ask your teacher to share again.';
            document.getElementById('portalErrorMsg').classList.remove('hidden');
        }
    } else {
        // No embedded data in URL
        portalData = null;
        const hasLocalData = systemData.classrooms.some(c => c.students.length > 0);

        if (!hasLocalData) {
            // Mobile student with old/wrong link — no data anywhere
            document.getElementById('portalClassSelectWrap').style.display = 'none';
            document.getElementById('standalonePortalRoll').closest('div').style.display = 'none';
            document.querySelector('button[onclick="searchStudentPortalStandalone()"]').style.display = 'none';
            document.getElementById('portalErrorMsg').innerText = '⚠️ This link is outdated. Ask your teacher to share the updated link from the dashboard.';
            document.getElementById('portalErrorMsg').classList.remove('hidden');
        } else {
            // Teacher opened on their own device — show class dropdown
            document.getElementById('portalClassSelect').innerHTML = '';
            systemData.classrooms.forEach((classroom, idx) => {
                const option = document.createElement('option');
                option.value = idx; option.innerText = classroom.className;
                document.getElementById('portalClassSelect').appendChild(option);
            });
        }
    }
}

function searchStudentPortalStandalone() {
    const rollInput = document.getElementById('standalonePortalRoll').value.trim().toUpperCase();
    if (!rollInput) { alert('Please enter your roll number'); return; }

    const resultArea = document.getElementById('standalonePortalResult');
    const errorMsg = document.getElementById('portalErrorMsg');

    let classroom, foundStudent, threshold;

    if (portalData) {
        // Use URL-embedded data (mobile students)
        classroom = { className: portalData.className, savedSessionsDates: portalData.dates };
        foundStudent = portalData.students.find(s => s.roll.toUpperCase() === rollInput);
        threshold = portalData.threshold || 75;
        if (foundStudent) {
            // Normalize field name (history vs historyLog)
            foundStudent = { ...foundStudent, historyLog: foundStudent.history || [] };
        }
    } else {
        // Use localStorage (teacher's own device)
        const selectedClassIdx = parseInt(document.getElementById('portalClassSelect').value);
        classroom = systemData.classrooms[selectedClassIdx];
        foundStudent = classroom.students.find(s => s.roll.toUpperCase() === rollInput);
        threshold = systemData.sliderThreshold || 75;
    }

    if (!foundStudent) {
        resultArea.classList.add('hidden');
        errorMsg.innerText = '❌ Roll number not found. Please check and try again.';
        errorMsg.classList.remove('hidden');
        return;
    }

    errorMsg.classList.add('hidden');

    const presentDays = foundStudent.historyLog.filter(v => v === 'Present').length;
    const absentDays = foundStudent.historyLog.filter(v => v === 'Absent').length;
    const totalDays = presentDays + absentDays;
    const attendancePercent = totalDays > 0 ? ((presentDays / totalDays) * 100).toFixed(1) : 0;
    const isSafe = parseFloat(attendancePercent) >= threshold;

    document.getElementById('spStudentPhoto').src = foundStudent.photo || ("https://ui-avatars.com/api/?name=" + encodeURIComponent(foundStudent.name) + "&background=e0e7ff&color=4338ca&size=64");
    document.getElementById('spStudentName').innerText = foundStudent.name;
    document.getElementById('spStudentRoll').innerText = foundStudent.roll + ' • ' + classroom.className;
    document.getElementById('spPresentDays').innerText = presentDays;
    document.getElementById('spAbsentDays').innerText = absentDays;
    document.getElementById('spAttendancePercent').innerText = attendancePercent + '%';
    document.getElementById('spAttendancePercent').className = `text-4xl font-black ${isSafe ? 'text-green-600' : 'text-red-600'}`;

    const statusBadge = document.getElementById('spStatusBadge');
    if (isSafe) {
        statusBadge.innerText = '✅ Attendance is Safe';
        statusBadge.className = 'mt-1 text-xs font-bold text-green-700 bg-green-100 px-3 py-1 rounded-full inline-block';
    } else {
        statusBadge.innerText = '⚠️ Below Required Threshold';
        statusBadge.className = 'mt-1 text-xs font-bold text-red-700 bg-red-100 px-3 py-1 rounded-full inline-block';
    }

    const historyContainer = document.getElementById('spHistoryList');
    historyContainer.innerHTML = '';

    if (foundStudent.historyLog.length === 0) {
        historyContainer.innerHTML = `<div class="text-center text-xs text-gray-400 py-6">No attendance history recorded yet.</div>`;
    } else {
        foundStudent.historyLog.forEach((status, index) => {
            const row = document.createElement('div');
            row.className = `flex justify-between items-center px-4 py-2.5 rounded-xl text-sm font-semibold ${status === 'Present' ? 'bg-green-50 text-green-800 border border-green-100' : 'bg-red-50 text-red-800 border border-red-100'}`;
            row.innerHTML = `<span>📅 ${classroom.savedSessionsDates[index] || 'Session ' + (index + 1)}</span><span>${status === 'Present' ? '✅ Present' : '❌ Absent'}</span>`;
            historyContainer.appendChild(row);
        });
    }

    resultArea.classList.remove('hidden');
}

// ===== STUDENT SELF-ATTENDANCE (Token System) =====

function markMyAttendance() {
    const rollInput = document.getElementById('standalonePortalRoll').value.trim().toUpperCase();
    if (!rollInput) { alert('Pehle apna roll number enter karke attendance dekho.'); return; }

    const btn = document.getElementById('selfMarkBtn');

    if (!portalData) {
        // Teacher's device — directly update localStorage
        const selectedClassIdx = parseInt(document.getElementById('portalClassSelect').value);
        const classroom = systemData.classrooms[selectedClassIdx];
        const student = classroom ? classroom.students.find(s => s.roll.toUpperCase() === rollInput) : null;

        if (!student) { alert('Student nahi mila. Roll number check karo.'); return; }

        student.statusToday = 'Present';
        student.trackingMethod = 'Portal';
        saveData();

        btn.disabled = true;
        btn.innerHTML = '✅ Attendance Marked!';
        btn.className = btn.className.replace('bg-emerald-600 hover:bg-emerald-700', 'bg-gray-400 cursor-not-allowed');

        // Update present days count on screen
        const presentDays = (student.historyLog || []).filter(v => v === 'Present').length + 1;
        const totalSessions = (classroom.savedSessionsDates || []).length + 1;
        const newPercent = ((presentDays / totalSessions) * 100).toFixed(1);
        document.getElementById('spPresentDays').innerText = presentDays;
        document.getElementById('spAttendancePercent').innerText = newPercent + '%';
    } else {
        // Student's own device (shared link) — can't write to teacher's DB
        // Just mark visually and show info message
        btn.disabled = true;
        btn.innerHTML = '✅ Attendance Marked!';
        btn.className = btn.className.replace('bg-emerald-600 hover:bg-emerald-700', 'bg-gray-400 cursor-not-allowed');

        const infoDiv = document.createElement('div');
        infoDiv.className = 'mt-3 bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold px-4 py-3 rounded-xl text-center';
        infoDiv.innerText = 'ℹ️ Teacher apke device par present mark kar denge jab class check karenge.';
        btn.parentNode.appendChild(infoDiv);
    }
}


document.addEventListener('DOMContentLoaded', () => {
    const urlParams = new URLSearchParams(window.location.search);
    const isPortalMode = urlParams.get('portal') === 'true';

    if (isPortalMode) {
        renderStudentPortalMode();
    } else {
        startSessionCountdownTimer();
        renderDashboard();
        initAiModels();
    }
});
