// State
let classes = JSON.parse(localStorage.getItem('testTrackerClasses')) || [];
let currentClassId = null;
let editingStudentId = null;

// DOM Elements
const classListEl = document.getElementById('class-list');
const dashboardEl = document.getElementById('dashboard');
const emptyStateEl = document.getElementById('empty-state');
const currentClassNameEl = document.getElementById('current-class-name');
const studentListEl = document.getElementById('student-list');

// Class Details Elements
const classStartDateInput = document.getElementById('class-start-date-input');
const classEndDateInput = document.getElementById('class-end-date-input');
const passingScoreInput = document.getElementById('passing-score-input');
const totalQuestionsInput = document.getElementById('total-questions-input');
const pointsPerQuestionInput = document.getElementById('points-per-question-input');
const instructorsListEl = document.getElementById('instructors-list');
const adminsListEl = document.getElementById('admins-list');
const addInstructorBtn = document.getElementById('add-instructor-btn');
const addAdminBtn = document.getElementById('add-admin-btn');
const exportCsvBtn = document.getElementById('export-csv-btn');

// Stats Elements
const studentCountEl = document.getElementById('student-count');
const classAverageEl = document.getElementById('class-average');
const passRateEl = document.getElementById('pass-rate');

// Modal Elements
const classModal = document.getElementById('class-modal');
const studentModal = document.getElementById('student-modal');
const studentModalTitle = document.getElementById('student-modal-title');
const addClassBtn = document.getElementById('add-class-btn');
const addStudentBtn = document.getElementById('add-student-btn');
const cancelClassBtn = document.getElementById('cancel-class-btn');
const cancelStudentBtn = document.getElementById('cancel-student-btn');
const saveClassBtn = document.getElementById('save-class-btn');
const saveStudentBtn = document.getElementById('save-student-btn');
const newClassNameInput = document.getElementById('new-class-name');
const studentNameInput = document.getElementById('student-name');
const studentTestVersionInput = document.getElementById('student-test-version');
const studentIncorrectInput = document.getElementById('student-incorrect');

// Initialization
function init() {
    // Migrate old data if necessary
    classes.forEach(c => {
        if (!c.instructors) c.instructors = [''];
        if (!c.administrators) c.administrators = [''];
        // Migration for date split
        if (c.date && !c.startDate) {
            c.startDate = c.date;
            delete c.date;
        }
        if (!c.startDate) c.startDate = '';
        if (!c.endDate) c.endDate = '';

        // Migration for settings
        if (c.passingScore === undefined) c.passingScore = 70;
        if (c.totalQuestions === undefined) c.totalQuestions = 50;
        if (c.pointsPerQuestion === undefined) c.pointsPerQuestion = 2;

        // Migration for test version
        c.students.forEach(s => {
            if (s.testVersion === undefined) s.testVersion = '';
        });
    });

    renderClassList();
    if (classes.length > 0) {
        // Optionally select the first class on load
        // selectClass(classes[0].id);
    }
}

// Data Management
function save() {
    localStorage.setItem('testTrackerClasses', JSON.stringify(classes));
    renderClassList();
    // We don't re-render dashboard here to avoid losing focus on inputs
}

function createClass(name) {
    const newClass = {
        id: Date.now().toString(),
        name: name,
        startDate: '',
        endDate: '',
        passingScore: 70,
        totalQuestions: 50,
        pointsPerQuestion: 2,
        instructors: [''],
        administrators: [''],
        students: []
    };
    classes.push(newClass);
    save();
    selectClass(newClass.id);
}

function calculateScore(incorrect, totalQuestions, pointsPerQuestion) {
    const maxScore = totalQuestions * pointsPerQuestion;
    const score = maxScore - (incorrect * pointsPerQuestion);
    return Math.max(0, score); // Ensure score doesn't go below 0
}

function addStudent(name, testVersion, incorrect) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    const score = calculateScore(incorrect, currentClass.totalQuestions, currentClass.pointsPerQuestion);

    currentClass.students.push({
        id: Date.now().toString(),
        name: name,
        testVersion: testVersion,
        incorrect: incorrect,
        score: score
    });

    save();
    renderDashboard(); // Re-render to show new student
}

function updateStudent(studentId, name, testVersion, incorrect) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    const student = currentClass.students.find(s => s.id === studentId);
    if (!student) return;

    student.name = name;
    student.testVersion = testVersion;
    student.incorrect = incorrect;
    student.score = calculateScore(incorrect, currentClass.totalQuestions, currentClass.pointsPerQuestion);

    save();
    renderDashboard();
}

function deleteStudent(studentId) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    currentClass.students = currentClass.students.filter(s => s.id !== studentId);
    save();
    renderDashboard();
}

function editStudent(studentId) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    const student = currentClass.students.find(s => s.id === studentId);
    if (!student) return;

    editingStudentId = studentId;
    studentNameInput.value = student.name;
    studentTestVersionInput.value = student.testVersion || '';
    studentIncorrectInput.value = student.incorrect;
    studentModalTitle.textContent = 'Edit Student';
    studentModal.classList.remove('hidden');
    studentNameInput.focus();
}

function deleteClass(classId, event) {
    event.stopPropagation();
    if (!confirm('Are you sure you want to delete this class?')) return;

    classes = classes.filter(c => c.id !== classId);
    if (currentClassId === classId) {
        currentClassId = null;
        dashboardEl.classList.add('hidden');
        emptyStateEl.classList.remove('hidden');
        currentClassNameEl.textContent = 'Select a Class';
    }
    save();
}

function updateClassDetails(field, value, index = null) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    if (field === 'startDate') {
        currentClass.startDate = value;
    } else if (field === 'endDate') {
        currentClass.endDate = value;
    } else if (field === 'passingScore') {
        currentClass.passingScore = parseInt(value) || 0;
        renderDashboard(); // Re-render to update pass/fail colors
    } else if (field === 'totalQuestions') {
        currentClass.totalQuestions = parseInt(value) || 0;
        recalculateScores(currentClass);
    } else if (field === 'pointsPerQuestion') {
        currentClass.pointsPerQuestion = parseFloat(value) || 0;
        recalculateScores(currentClass);
    } else if (field === 'instructors') {
        currentClass.instructors[index] = value;
    } else if (field === 'administrators') {
        currentClass.administrators[index] = value;
    }
    save();
}

function recalculateScores(cls) {
    cls.students.forEach(student => {
        student.score = calculateScore(student.incorrect, cls.totalQuestions, cls.pointsPerQuestion);
    });
    renderDashboard();
}

function addDynamicField(type) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    if (type === 'instructors') {
        currentClass.instructors.push('');
    } else if (type === 'administrators') {
        currentClass.administrators.push('');
    }
    save();
    renderClassDetails(); // Re-render inputs
}

function removeDynamicField(type, index) {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    if (type === 'instructors') {
        currentClass.instructors.splice(index, 1);
        if (currentClass.instructors.length === 0) currentClass.instructors.push('');
    } else if (type === 'administrators') {
        currentClass.administrators.splice(index, 1);
        if (currentClass.administrators.length === 0) currentClass.administrators.push('');
    }
    save();
    renderClassDetails();
}

function exportCSV() {
    const currentClass = classes.find(c => c.id === currentClassId);
    if (!currentClass) return;

    let csvContent = "data:text/csv;charset=utf-8,";

    // Header Info
    csvContent += `Class Name,${currentClass.name}\n`;
    csvContent += `Start Date,${currentClass.startDate}\n`;
    csvContent += `End Date,${currentClass.endDate}\n`;
    csvContent += `Passing Score,${currentClass.passingScore}%\n`;
    csvContent += `Total Questions,${currentClass.totalQuestions}\n`;
    csvContent += `Points per Question,${currentClass.pointsPerQuestion}\n`;
    csvContent += `Instructors,${currentClass.instructors.join('; ')}\n`;
    csvContent += `Administrators,${currentClass.administrators.join('; ')}\n\n`;

    // Table Header
    csvContent += "Student Name,Test Version,Incorrect Questions,Score,Pass/Fail\n";

    // Student Data
    currentClass.students.forEach(student => {
        const maxScore = currentClass.totalQuestions * currentClass.pointsPerQuestion;
        const percentage = maxScore > 0 ? Math.round((student.score / maxScore) * 100) : 0;
        const passFail = percentage >= currentClass.passingScore ? "Pass" : "Fail";
        csvContent += `${student.name},${student.testVersion || ''},${student.incorrect},${student.score}/${maxScore} (${percentage}%),${passFail}\n`;
    });

    // Download
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${currentClass.name.replace(/\s+/g, '_')}_scores.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// UI Rendering
function renderClassList() {
    classListEl.innerHTML = '';
    classes.forEach(cls => {
        const li = document.createElement('li');
        li.className = `class-item ${cls.id === currentClassId ? 'active' : ''}`;
        li.onclick = () => selectClass(cls.id);

        li.innerHTML = `
            <span>${cls.name}</span>
            <button class="delete-btn" onclick="deleteClass('${cls.id}', event)">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
            </button>
        `;
        classListEl.appendChild(li);
    });
}

function selectClass(id) {
    currentClassId = id;
    const cls = classes.find(c => c.id === id);
    if (!cls) return;

    currentClassNameEl.textContent = cls.name;
    dashboardEl.classList.remove('hidden');
    emptyStateEl.classList.add('hidden');

    renderClassList(); // To update active state
    renderClassDetails();
    renderDashboard();
}

function renderClassDetails() {
    const cls = classes.find(c => c.id === currentClassId);
    if (!cls) return;

    // Dates
    classStartDateInput.value = cls.startDate || '';
    classEndDateInput.value = cls.endDate || '';

    // Settings
    passingScoreInput.value = cls.passingScore;
    totalQuestionsInput.value = cls.totalQuestions;
    pointsPerQuestionInput.value = cls.pointsPerQuestion;

    // Instructors
    instructorsListEl.innerHTML = '';
    cls.instructors.forEach((inst, index) => {
        const div = document.createElement('div');
        div.className = 'dynamic-item';
        div.innerHTML = `
            <input type="text" value="${inst}" placeholder="Instructor Name" onchange="updateClassDetails('instructors', this.value, ${index})">
            <button class="delete-btn" onclick="removeDynamicField('instructors', ${index})">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
        `;
        instructorsListEl.appendChild(div);
    });

    // Administrators
    adminsListEl.innerHTML = '';
    cls.administrators.forEach((admin, index) => {
        const div = document.createElement('div');
        div.className = 'dynamic-item';
        div.innerHTML = `
            <input type="text" value="${admin}" placeholder="Administrator Name" onchange="updateClassDetails('administrators', this.value, ${index})">
            <button class="delete-btn" onclick="removeDynamicField('administrators', ${index})">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
            </button>
        `;
        adminsListEl.appendChild(div);
    });
}

function renderDashboard() {
    const cls = classes.find(c => c.id === currentClassId);
    if (!cls) return;

    // Stats
    const totalStudents = cls.students.length;
    const maxScore = cls.totalQuestions * cls.pointsPerQuestion;

    // Calculate average percentage
    const totalPercentage = cls.students.reduce((sum, s) => {
        const p = maxScore > 0 ? (s.score / maxScore) * 100 : 0;
        return sum + p;
    }, 0);
    const average = totalStudents > 0 ? Math.round(totalPercentage / totalStudents) : 0;

    // Calculate passing count based on percentage
    const passingCount = cls.students.filter(s => {
        const p = maxScore > 0 ? (s.score / maxScore) * 100 : 0;
        return p >= cls.passingScore;
    }).length;

    const passRate = totalStudents > 0 ? Math.round((passingCount / totalStudents) * 100) : 0;

    studentCountEl.textContent = totalStudents;
    classAverageEl.textContent = `${average}%`;
    passRateEl.textContent = `${passRate}%`;

    // Update target label
    const passRateLabel = passRateEl.nextElementSibling;
    if (passRateLabel) passRateLabel.textContent = `Target: ${cls.passingScore}%`;

    // Color coding stats
    classAverageEl.style.color = average >= cls.passingScore ? 'var(--success)' : (average > 0 ? 'var(--danger)' : 'var(--text-primary)');
    passRateEl.style.color = passRate >= 70 ? 'var(--success)' : (passRate > 0 ? 'var(--danger)' : 'var(--text-primary)');

    // Table
    studentListEl.innerHTML = '';
    cls.students.forEach(student => {
        const maxScore = cls.totalQuestions * cls.pointsPerQuestion;
        const percentage = maxScore > 0 ? Math.round((student.score / maxScore) * 100) : 0;

        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${student.name}</td>
            <td>${student.testVersion || '-'}</td>
            <td>${student.incorrect}</td>
            <td class="${percentage >= cls.passingScore ? 'score-good' : 'score-bad'}">
                ${percentage}% <span style="font-size: 0.8em; opacity: 0.7;">(${student.score}/${maxScore})</span>
            </td>
            <td>
                <button class="edit-btn" onclick="editStudent('${student.id}')" style="margin-right: 0.5rem;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg>
                </button>
                <button class="delete-btn" onclick="deleteStudent('${student.id}')">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
                </button>
            </td>
        `;
        studentListEl.appendChild(tr);
    });
}

// Event Listeners
classStartDateInput.addEventListener('change', (e) => updateClassDetails('startDate', e.target.value));
classEndDateInput.addEventListener('change', (e) => updateClassDetails('endDate', e.target.value));
passingScoreInput.addEventListener('change', (e) => updateClassDetails('passingScore', e.target.value));
totalQuestionsInput.addEventListener('change', (e) => updateClassDetails('totalQuestions', e.target.value));
pointsPerQuestionInput.addEventListener('change', (e) => updateClassDetails('pointsPerQuestion', e.target.value));
addInstructorBtn.addEventListener('click', () => addDynamicField('instructors'));
addAdminBtn.addEventListener('click', () => addDynamicField('administrators'));
exportCsvBtn.addEventListener('click', exportCSV);

addClassBtn.addEventListener('click', () => {
    classModal.classList.remove('hidden');
    newClassNameInput.value = '';
    newClassNameInput.focus();
});

cancelClassBtn.addEventListener('click', () => {
    classModal.classList.add('hidden');
});

saveClassBtn.addEventListener('click', () => {
    const name = newClassNameInput.value.trim();
    if (name) {
        createClass(name);
        classModal.classList.add('hidden');
    }
});

addStudentBtn.addEventListener('click', () => {
    editingStudentId = null;
    studentModalTitle.textContent = 'Add Student';
    studentModal.classList.remove('hidden');
    studentNameInput.value = '';
    studentTestVersionInput.value = '';
    studentIncorrectInput.value = '';
    studentNameInput.focus();
});

cancelStudentBtn.addEventListener('click', () => {
    studentModal.classList.add('hidden');
    editingStudentId = null;
});

saveStudentBtn.addEventListener('click', () => {
    const name = studentNameInput.value.trim();
    const testVersion = studentTestVersionInput.value.trim();
    const incorrect = parseInt(studentIncorrectInput.value);

    // Get current class settings for validation
    const currentClass = classes.find(c => c.id === currentClassId);
    const maxIncorrect = currentClass ? currentClass.totalQuestions : 50;

    if (name && !isNaN(incorrect) && incorrect >= 0 && incorrect <= maxIncorrect) {
        if (editingStudentId) {
            updateStudent(editingStudentId, name, testVersion, incorrect);
        } else {
            addStudent(name, testVersion, incorrect);
        }
        studentModal.classList.add('hidden');
        editingStudentId = null;
    } else {
        alert(`Please enter a valid name and number of incorrect questions (0-${maxIncorrect}).`);
    }
});

// Close modals on outside click
window.addEventListener('click', (e) => {
    if (e.target === classModal) classModal.classList.add('hidden');
    if (e.target === studentModal) {
        studentModal.classList.add('hidden');
        editingStudentId = null;
    }
});

// Start
init();
