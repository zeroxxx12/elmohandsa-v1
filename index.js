import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getDatabase, ref, set, get, child, update, onValue } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyA_G83tgAJDaFtT6gaV9CHz2SliQloEIj0",
    authDomain: "el-mohandsa.firebaseapp.com",
    databaseURL: "https://el-mohandsa-default-rtdb.europe-west1.firebasedatabase.app",
    projectId: "el-mohandsa",
    storageBucket: "el-mohandsa.firebasestorage.app",
    messagingSenderId: "858599471649",
    appId: "1:858599471649:web:036e25d59bacae9ddd0160",
    measurementId: "G-0Y72Q0GWVM"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// Application state
let currentUser = null;
let currentStudentData = null;
let currentExam = null;
let examAnswers = {};
let watchedVideos = {};
let videoAttendance = {};
let completedExams = {};
let examTimer = null;
let examEndTime = null;
let chatListener = null;
let currentTeacherId = null;
let currentVideoId = null;
let videoWatchTimer = null;
let videoWatchStartTime = null;
let videoWatchedPercentage = 0;
let currentVideoElement = null;
let attendanceRecorded = {};
let videoWatchDuration = 0; // مدة المشاهدة بالثواني
let confirmButtonShown = false; // لمنع ظهور الزر أكثر من مرة
let sixMinutesTimer = null; // مؤقت الـ 6 دقائق

// DOM Elements
const loginContainer = document.getElementById('loginContainer');
const dashboard = document.getElementById('dashboard');
const tabs = document.querySelectorAll('.tab');
const forms = document.querySelectorAll('.form');
const studentForm = document.getElementById('studentForm');
const parentForm = document.getElementById('parentForm');
const errorMessage = document.getElementById('errorMessage');
const successMessage = document.getElementById('successMessage');
const loading = document.getElementById('loading');
const logoutBtn = document.getElementById('logoutBtn');
const studentSections = document.getElementById('studentSections');
const parentSections = document.getElementById('parentSections');
const contentArea = document.getElementById('contentArea');
const contentTitle = document.getElementById('contentTitle');
const contentData = document.getElementById('contentData');
const examModal = document.getElementById('examModal');
const closeModal = document.getElementById('closeModal');
const examQuestions = document.getElementById('examQuestions');
const submitExamBtn = document.getElementById('submitExamBtn');
const timerDisplay = document.getElementById('timerDisplay');
const submissionModal = document.getElementById('submissionModal');
const closeSubmissionModal = document.getElementById('closeSubmissionModal');
const submissionModalTitle = document.getElementById('submissionModalTitle');
const submissionForm = document.getElementById('submissionForm');
const submissionDetails = document.getElementById('submissionDetails');
const submissionHomeworkTitle = document.getElementById('submissionHomeworkTitle');
const submissionNotes = document.getElementById('submissionNotes');
const submissionImage = document.getElementById('submissionImage');
const submissionImagePreview = document.getElementById('submissionImagePreview');
const previewSubmissionImage = document.getElementById('previewSubmissionImage');
const removeSubmissionImage = document.getElementById('removeSubmissionImage');
const submitHomeworkBtn = document.getElementById('submitHomeworkBtn');
const submissionDetailsCard = document.getElementById('submissionDetailsCard');
const submissionCommentsList = document.getElementById('submissionCommentsList');
const chatModal = document.getElementById('chatModal');
const closeChatModal = document.getElementById('closeChatModal');
const chatTeacherAvatar = document.getElementById('chatTeacherAvatar');
const chatTeacherName = document.getElementById('chatTeacherName');
const chatMessages = document.getElementById('chatMessages');
const chatMessageInput = document.getElementById('chatMessageInput');
const chatFileInput = document.getElementById('chatFileInput');
const sendChatBtn = document.getElementById('sendChatBtn');

// Image Modal Elements
const imageModal = document.getElementById('imageModal');
const modalImage = document.getElementById('modalImage');
const closeImageModal = document.getElementById('closeImageModal');
const zoomInBtn = document.getElementById('zoomInBtn');
const zoomOutBtn = document.getElementById('zoomOutBtn');
const resetZoomBtn = document.getElementById('resetZoomBtn');

// Video Modal Elements
const videoModal = document.getElementById('videoModal');
const videoPlayerContainer = document.getElementById('videoPlayerContainer');
const closeVideoBtn = document.getElementById('closeVideoBtn');
const videoModalTitle = document.getElementById('videoModalTitle');
const videoModalDesc = document.getElementById('videoModalDesc');
const videoModalDate = document.getElementById('videoModalDate');
const videoModalTeacher = document.getElementById('videoModalTeacher');
const videoModalSubject = document.getElementById('videoModalSubject');
const videoProgressContainer = document.getElementById('videoProgressContainer');
const videoProgressBar = document.getElementById('videoProgressBar');
const videoWatchStatus = document.getElementById('videoWatchStatus');
const attendanceButtonContainer = document.getElementById('attendanceButtonContainer');

// Tab switching
tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        const tabId = tab.getAttribute('data-tab');
        
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        
        forms.forEach(form => form.classList.remove('active'));
        document.getElementById(`${tabId}Form`).classList.add('active');
    });
});

// Check if user is already logged in
function checkAuthState() {
    const savedUser = localStorage.getItem('el_mohandsa_user');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            showDashboard();
            loadUserData();
            loadCompletedExams();
            loadVideoAttendance();
            loadAttendanceRecorded();
            loadTeacherId();
            contentArea.style.display = 'none';
        } catch (e) {
            console.error('Error parsing saved user:', e);
            localStorage.removeItem('el_mohandsa_user');
        }
    }
}

// Load teacher ID
async function loadTeacherId() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, 'users'));
        
        if (snapshot.exists()) {
            const users = snapshot.val();
            const teacher = Object.entries(users).find(([id, user]) => user.role === 'teacher');
            if (teacher) {
                currentTeacherId = teacher[0];
            }
        }
    } catch (error) {
        console.error('Error loading teacher ID:', error);
    }
}

// Load completed exams from database
async function loadCompletedExams() {
    if (!currentUser || currentUser.role !== 'student') return;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `grades/${currentUser.id}`));
        
        if (snapshot.exists()) {
            completedExams = snapshot.val();
        } else {
            completedExams = {};
        }
    } catch (error) {
        console.error('Error loading completed exams:', error);
        completedExams = {};
    }
}

// Load video attendance from database
async function loadVideoAttendance() {
    if (!currentUser || currentUser.role !== 'student') return;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `video_attendance/${currentUser.id}`));
        
        if (snapshot.exists()) {
            videoAttendance = snapshot.val();
        } else {
            videoAttendance = {};
        }
    } catch (error) {
        console.error('Error loading video attendance:', error);
        videoAttendance = {};
    }
}

// Load attendance recorded status
async function loadAttendanceRecorded() {
    if (!currentUser || currentUser.role !== 'student') return;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `attendance/${currentUser.id}`));
        
        if (snapshot.exists()) {
            const attendance = snapshot.val();
            Object.values(attendance).forEach(record => {
                if (record.videoId) {
                    attendanceRecorded[record.videoId] = true;
                }
            });
        }
    } catch (error) {
        console.error('Error loading attendance recorded:', error);
    }
}

// Check if exam is expired
function isExamExpired(exam) {
    if (!exam.expiryDate) return false;
    const now = Date.now();
    return now > exam.expiryDate;
}

// Check if exam is completed
function isExamCompleted(examId) {
    return completedExams && completedExams[examId];
}

// Student Login
studentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const firstName = document.getElementById('firstName').value.trim();
    const secondName = document.getElementById('secondName').value.trim();
    const thirdName = document.getElementById('thirdName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const whatsappNumber = document.getElementById('whatsappNumber').value.trim();
    const code = document.getElementById('studentCode').value.trim();
    const grade = document.getElementById('studentGrade').value;
    
    if (!firstName || !secondName || !thirdName || !lastName || !whatsappNumber || !code || !grade) {
        showError('يرجى ملء جميع الحقول');
        return;
    }
    
    const fullName = `${firstName} ${secondName} ${thirdName} ${lastName}`;
    
    showLoading();
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `codes/${code}`));
        
        if (snapshot.exists()) {
            const codeData = snapshot.val();
            
            if (codeData.used) {
                showError('هذا الكود مستخدم بالفعل');
                return;
            }
            
            if (codeData.role !== 'student') {
                showError('هذا الكود ليس كود طالب');
                return;
            }
            
            if (codeData.grade !== grade) {
                showError('الكود لا يطابق الصف الدراسي المحدد');
                return;
            }
            
            currentUser = {
                id: code,
                firstName: firstName,
                secondName: secondName,
                thirdName: thirdName,
                lastName: lastName,
                fullName: fullName,
                whatsappNumber: whatsappNumber,
                role: 'student',
                grade: grade,
                studentCode: code,
                parentCode: codeData.parentCode || '',
                isActive: true,
                createdAt: Date.now()
            };
            
            await set(ref(database, `users/${code}`), currentUser);
            
            await set(ref(database, `student_details/${code}`), {
                firstName: firstName,
                secondName: secondName,
                thirdName: thirdName,
                lastName: lastName,
                fullName: fullName,
                whatsappNumber: whatsappNumber,
                grade: grade,
                parentCode: codeData.parentCode || '',
                registeredAt: Date.now()
            });
            
            await update(ref(database, `codes/${code}`), { 
                used: true, 
                studentId: code,
                studentName: fullName,
                usedAt: Date.now()
            });
            
            localStorage.setItem('el_mohandsa_user', JSON.stringify(currentUser));
            
            showSuccess('تم تسجيل الدخول بنجاح');
            setTimeout(() => {
                showDashboard();
                loadUserData();
                loadCompletedExams();
                loadVideoAttendance();
                loadAttendanceRecorded();
                loadTeacherId();
                contentArea.style.display = 'none';
            }, 1000);
            
        } else {
            showError('كود الطالب غير صحيح');
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('حدث خطأ في تسجيل الدخول');
    } finally {
        hideLoading();
    }
});

// Parent Login
parentForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const studentCode = document.getElementById('parentStudentCode').value.trim();
    const parentCode = document.getElementById('parentCode').value.trim();
    const phone = document.getElementById('parentPhone').value.trim();
    
    if (!studentCode || !parentCode || !phone) {
        showError('يرجى ملء جميع الحقول');
        return;
    }
    
    showLoading();
    
    try {
        const dbRef = ref(database);
        
        const parentSnapshot = await get(child(dbRef, `codes/${parentCode}`));
        
        if (!parentSnapshot.exists()) {
            showError('كود ولي الأمر غير صحيح');
            return;
        }
        
        const parentCodeData = parentSnapshot.val();
        
        if (parentCodeData.used) {
            showError('كود ولي الأمر مستخدم بالفعل');
            return;
        }
        
        if (parentCodeData.role !== 'parent') {
            showError('هذا الكود ليس كود ولي أمر');
            return;
        }
        
        const studentSnapshot = await get(child(dbRef, `users/${studentCode}`));
        
        if (!studentSnapshot.exists()) {
            showError('كود الطالب غير صحيح');
            return;
        }
        
        const studentData = studentSnapshot.val();
        
        if (studentData.parentCode !== parentCode) {
            showError('كود ولي الأمر لا يطابق كود الطالب');
            return;
        }
        
        const studentDetailsSnapshot = await get(child(dbRef, `student_details/${studentCode}`));
        const studentDetails = studentDetailsSnapshot.exists() ? studentDetailsSnapshot.val() : {};
        
        currentUser = {
            id: parentCode,
            name: `ولي أمر ${studentDetails.fullName || studentData.fullName || studentData.name}`,
            role: 'parent',
            studentId: studentCode,
            studentName: studentDetails.fullName || studentData.fullName || studentData.name,
            studentGrade: studentData.grade,
            phone: phone,
            whatsappNumber: phone,
            isActive: true,
            createdAt: Date.now()
        };
        
        await set(ref(database, `users/${parentCode}`), currentUser);
        
        await update(ref(database, `codes/${parentCode}`), { 
            used: true, 
            parentId: parentCode,
            studentId: studentCode,
            studentName: studentDetails.fullName || studentData.fullName || studentData.name,
            usedAt: Date.now()
        });
        
        localStorage.setItem('el_mohandsa_user', JSON.stringify(currentUser));
        
        showSuccess('تم تسجيل الدخول بنجاح');
        setTimeout(() => {
            showDashboard();
            loadUserData();
            loadVideoAttendance();
            loadAttendanceRecorded();
            loadTeacherId();
            contentArea.style.display = 'none';
        }, 1000);
        
    } catch (error) {
        console.error('Parent login error:', error);
        showError('حدث خطأ في تسجيل الدخول');
    } finally {
        hideLoading();
    }
});

// Logout
logoutBtn.addEventListener('click', () => {
    if (confirm('هل أنت متأكد من تسجيل الخروج؟')) {
        localStorage.removeItem('el_mohandsa_user');
        currentUser = null;
        currentStudentData = null;
        completedExams = {};
        videoAttendance = {};
        attendanceRecorded = {};
        
        if (chatListener) {
            chatListener();
            chatListener = null;
        }
        
        if (videoWatchTimer) {
            clearInterval(videoWatchTimer);
            videoWatchTimer = null;
        }
        
        if (sixMinutesTimer) {
            clearTimeout(sixMinutesTimer);
            sixMinutesTimer = null;
        }
        
        studentForm.reset();
        parentForm.reset();
        
        dashboard.style.display = 'none';
        loginContainer.style.display = 'block';
        contentArea.style.display = 'none';
        
        studentSections.style.display = 'none';
        parentSections.style.display = 'none';
    }
});

// Show dashboard
function showDashboard() {
    loginContainer.style.display = 'none';
    dashboard.style.display = 'block';
    
    if (currentUser.role === 'student') {
        studentSections.style.display = 'grid';
        parentSections.style.display = 'none';
    } else {
        studentSections.style.display = 'none';
        parentSections.style.display = 'grid';
    }
}

// Load user data
function loadUserData() {
    const name = currentUser.role === 'student' ? currentUser.fullName : currentUser.name;
    document.getElementById('userName').textContent = name;
    document.getElementById('userRole').textContent = 
        currentUser.role === 'student' ? 'طالب' : 'ولي أمر';
    
    document.getElementById('userAvatar').textContent = 
        name.charAt(0);
    
    if (currentUser.role === 'student') {
        const gradeText = getGradeText(currentUser.grade);
        document.getElementById('roleBadge').textContent = 
            `طالب - ${gradeText}`;
    } else {
        const gradeText = getGradeText(currentUser.studentGrade);
        document.getElementById('roleBadge').textContent = 
            `ولي أمر - ${currentUser.studentName} - ${gradeText}`;
    }
    
    if (currentUser.role === 'parent') {
        loadStudentData(currentUser.studentId);
    }
}

// Get grade text
function getGradeText(grade) {
    const grades = {
        'first_secondary': 'الصف الأول الثانوي',
        'second_secondary': 'الصف الثاني الثانوي',
        'third_secondary': 'الصف الثالث الثانوي'
    };
    return grades[grade] || grade;
}

// Load student data for parent
async function loadStudentData(studentId) {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `student_details/${studentId}`));
        
        if (snapshot.exists()) {
            currentStudentData = snapshot.val();
        }
    } catch (error) {
        console.error('Error loading student data:', error);
    }
}

// Section buttons
document.querySelectorAll('.section-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        const section = btn.getAttribute('data-section');
        showSection(section);
    });
});

// Show section content
function showSection(section) {
    contentArea.style.display = 'block';
    contentData.innerHTML = '<div class="loading"><div class="spinner"></div><p>جاري التحميل...</p></div>';
    
    setTimeout(() => {
        contentArea.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
    
    if (currentUser.role === 'student') {
        showStudentSection(section);
    } else {
        showParentSection(section);
    }
}

// Show student section
function showStudentSection(section) {
    switch(section) {
        case 'exams':
            contentTitle.textContent = 'الامتحانات المتاحة';
            showExams();
            break;
        case 'videos':
            contentTitle.textContent = 'الفيديوهات التعليمية';
            showVideos();
            break;
        case 'homework':
            contentTitle.textContent = 'الواجبات المطلوبة';
            showHomework();
            break;
        case 'mySubmissions':
            contentTitle.textContent = 'حلولي المقدمة';
            showMySubmissions();
            break;
        case 'chat':
            contentTitle.textContent = 'محادثة المعلم';
            showChat();
            break;
        case 'attendance':
            contentTitle.textContent = 'سجل الحضور والغياب';
            showAttendance();
            break;
        case 'grades':
            contentTitle.textContent = 'الدرجات والنتائج';
            showGrades();
            break;
        default:
            contentData.innerHTML = '<div class="no-content">القسم غير متاح</div>';
    }
}

// Show parent section
function showParentSection(section) {
    switch(section) {
        case 'studentInfo':
            contentTitle.textContent = 'معلومات الطالب';
            showStudentInfo();
            break;
        case 'parentSubmissions':
            contentTitle.textContent = 'حلول الواجبات المقدمة';
            showParentSubmissions();
            break;
        case 'attendance':
            contentTitle.textContent = 'سجل حضور وغياب الطالب';
            showAttendance();
            break;
        case 'grades':
            contentTitle.textContent = 'درجات الطالب';
            showGrades();
            break;
        default:
            contentData.innerHTML = '<div class="no-content">القسم غير متاح</div>';
    }
}

// Show exams from database
async function showExams() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, 'exams'));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = '<div class="no-content">لا توجد امتحانات متاحة حالياً</div>';
            return;
        }
        
        const exams = snapshot.val();
        const grade = currentUser.grade;
        
        const filteredExams = Object.entries(exams)
            .filter(([id, exam]) => exam.grade === grade && exam.isPublished !== false)
            .map(([id, exam]) => ({ id, ...exam }));
        
        if (filteredExams.length === 0) {
            contentData.innerHTML = '<div class="no-content">لا توجد امتحانات متاحة لصفك الدراسي</div>';
            return;
        }
        
        contentData.innerHTML = '';
        
        filteredExams.forEach(exam => {
            const examCard = document.createElement('div');
            examCard.className = 'exam-card';
            
            const isExpired = isExamExpired(exam);
            const isCompleted = isExamCompleted(exam.id);
            
            if (isExpired) {
                examCard.classList.add('expired');
            } else if (isCompleted) {
                examCard.classList.add('completed');
            }
            
            let statusBadge = '';
            let buttonHtml = '';
            
            if (isExpired) {
                statusBadge = '<span class="status-badge status-expired"><i class="fas fa-clock"></i> منتهي الصلاحية</span>';
                buttonHtml = '<button class="take-exam-btn" disabled><i class="fas fa-ban"></i> غير متاح</button>';
            } else if (isCompleted) {
                const grade = completedExams[exam.id];
                statusBadge = `<span class="status-badge status-completed"><i class="fas fa-check-circle"></i> تم الأداء - الدرجة: ${grade.score}/${grade.total} (${grade.percentage}%)</span>`;
                buttonHtml = '<button class="take-exam-btn" disabled><i class="fas fa-lock"></i> تم الأداء</button>';
            } else {
                statusBadge = '<span class="status-badge status-available"><i class="fas fa-clock"></i> متاح</span>';
                buttonHtml = `<button class="take-exam-btn" data-exam-id="${exam.id}"><i class="fas fa-pen"></i> بدء الامتحان</button>`;
            }
            
            examCard.innerHTML = `
                <h4 class="exam-title"><i class="fas fa-file-alt"></i> ${exam.title}</h4>
                <div class="exam-info">
                    <span><i class="far fa-clock"></i> ${exam.duration || 60} دقيقة</span>
                    <span><i class="far fa-calendar"></i> ${new Date(exam.createdAt).toLocaleDateString('ar-EG')}</span>
                    <span><i class="fas fa-question-circle"></i> ${exam.questions ? exam.questions.length : 0} سؤال</span>
                    ${exam.subject ? `<span><i class="fas fa-book"></i> ${exam.subject}</span>` : ''}
                    ${statusBadge}
                </div>
                ${exam.description ? `<p style="color: #9CA3AF; margin-bottom: 15px;">${exam.description}</p>` : ''}
                ${buttonHtml}
            `;
            
            contentData.appendChild(examCard);
        });
        
        document.querySelectorAll('.take-exam-btn:not([disabled])').forEach(btn => {
            btn.addEventListener('click', () => {
                const examId = btn.getAttribute('data-exam-id');
                startExam(examId);
            });
        });
        
    } catch (error) {
        console.error('Error loading exams:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الامتحانات</div>';
    }
}

// Show videos from database
async function showVideos() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, 'videos'));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = '<div class="no-content">لا توجد فيديوهات متاحة حالياً</div>';
            return;
        }
        
        const videos = snapshot.val();
        const grade = currentUser.grade;
        
        const filteredVideos = Object.entries(videos)
            .filter(([id, video]) => video.grade === grade && video.isPublished !== false)
            .map(([id, video]) => ({ id, ...video }));
        
        if (filteredVideos.length === 0) {
            contentData.innerHTML = '<div class="no-content">لا توجد فيديوهات متاحة لصفك الدراسي</div>';
            return;
        }
        
        // Load watched videos status
        await loadWatchedVideos();
        
        contentData.innerHTML = '';
        
        filteredVideos.forEach(video => {
            const videoCard = document.createElement('div');
            videoCard.className = 'video-card';
            
            const isWatched = watchedVideos && watchedVideos[video.id];
            const isAttendanceRecorded = videoAttendance && videoAttendance[video.id] || attendanceRecorded[video.id];
            
            let watchStatus = '';
            if (isAttendanceRecorded) {
                watchStatus = '<span class="status-badge status-completed"><i class="fas fa-check-circle"></i> تمت المشاهدة - تم تسجيل الحضور ✓</span>';
            } else if (isWatched) {
                watchStatus = '<span class="status-badge status-available"><i class="fas fa-eye"></i> تمت المشاهدة جزئياً</span>';
            } else {
                watchStatus = '<span class="status-badge status-pending"><i class="fas fa-clock"></i> لم تتم المشاهدة</span>';
            }
            
            videoCard.innerHTML = `
                <h4 class="video-title"><i class="fas fa-video"></i> ${video.title}</h4>
                <div class="video-info">
                    <span><i class="far fa-calendar"></i> ${new Date(video.createdAt).toLocaleDateString('ar-EG')}</span>
                    <span><i class="fas fa-chalkboard-teacher"></i> ${video.teacher || 'معلم'}</span>
                    <span><i class="fas fa-book"></i> ${video.subject || 'غير محدد'}</span>
                    ${watchStatus}
                </div>
                <p style="color: #9CA3AF; margin-bottom: 15px;">${video.description || ''}</p>
                <button class="watch-video-btn" data-video-id="${video.id}" 
                        data-video-url="${video.url}" 
                        data-video-title="${video.title}"
                        data-video-desc="${video.description || ''}"
                        data-video-date="${new Date(video.createdAt).toLocaleDateString('ar-EG')}"
                        data-video-teacher="${video.teacher || 'معلم'}"
                        data-video-subject="${video.subject || 'غير محدد'}">
                    <i class="fas fa-play"></i> مشاهدة الفيديو
                </button>
            `;
            
            contentData.appendChild(videoCard);
        });
        
        document.querySelectorAll('.watch-video-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const videoId = btn.getAttribute('data-video-id');
                const videoUrl = btn.getAttribute('data-video-url');
                const videoTitle = btn.getAttribute('data-video-title');
                const videoDesc = btn.getAttribute('data-video-desc');
                const videoDate = btn.getAttribute('data-video-date');
                const videoTeacher = btn.getAttribute('data-video-teacher');
                const videoSubject = btn.getAttribute('data-video-subject');
                
                showVideoInModal(videoId, videoUrl, videoTitle, videoDesc, videoDate, videoTeacher, videoSubject);
            });
        });
        
    } catch (error) {
        console.error('Error loading videos:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الفيديوهات</div>';
    }
}

// Load watched videos from database
async function loadWatchedVideos() {
    if (!currentUser || currentUser.role !== 'student') return;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `video_watching/${currentUser.id}`));
        
        if (snapshot.exists()) {
            watchedVideos = snapshot.val();
        } else {
            watchedVideos = {};
        }
    } catch (error) {
        console.error('Error loading watched videos:', error);
        watchedVideos = {};
    }
}

// Show homework
async function showHomework() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, 'homework'));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = '<div class="no-content">لا توجد واجبات متاحة حالياً</div>';
            return;
        }
        
        const homework = snapshot.val();
        const grade = currentUser.grade;
        
        const filteredHomework = Object.entries(homework)
            .filter(([id, hw]) => hw.grade === grade && hw.isPublished !== false)
            .map(([id, hw]) => ({ id, ...hw }));
        
        if (filteredHomework.length === 0) {
            contentData.innerHTML = '<div class="no-content">لا توجد واجبات متاحة لصفك الدراسي</div>';
            return;
        }
        
        // Check which homework are already submitted
        const submissionsSnapshot = await get(child(dbRef, `homework_submissions/${currentUser.id}`));
        const submittedHomework = submissionsSnapshot.exists() ? submissionsSnapshot.val() : {};
        
        contentData.innerHTML = '';
        
        filteredHomework.forEach(hw => {
            const homeworkCard = document.createElement('div');
            homeworkCard.className = 'homework-card';
            
            const isSubmitted = submittedHomework[hw.id];
            const dueDate = hw.dueDate ? new Date(hw.dueDate).toLocaleDateString('ar-EG') : 'غير محدد';
            const isLate = hw.dueDate ? Date.now() > hw.dueDate : false;
            
            let statusBadge = '';
            if (isSubmitted) {
                statusBadge = '<span class="status-badge status-completed"><i class="fas fa-check-circle"></i> تم التسليم</span>';
            } else if (isLate) {
                statusBadge = '<span class="status-badge status-expired"><i class="fas fa-exclamation-circle"></i> تأخر في التسليم</span>';
            } else {
                statusBadge = '<span class="status-badge status-available"><i class="fas fa-clock"></i> متاح للتسليم</span>';
            }
            
            homeworkCard.innerHTML = `
                <h4 class="homework-title"><i class="fas fa-book"></i> ${hw.title}</h4>
                <div class="homework-info">
                    <span><i class="fas fa-calendar-alt"></i> تاريخ التسليم: ${dueDate}</span>
                    <span><i class="fas fa-book"></i> ${hw.subject || 'غير محدد'}</span>
                    ${statusBadge}
                </div>
                <p style="color: #9CA3AF; margin-bottom: 15px;">${hw.description || ''}</p>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <a href="${hw.fileUrl}" target="_blank" class="download-homework-btn">
                        <i class="fas fa-download"></i> تحميل الواجب PDF
                    </a>
                    ${!isSubmitted ? `
                        <button class="submit-homework-btn" data-homework-id="${hw.id}" data-homework-title="${hw.title}">
                            <i class="fas fa-upload"></i> تسليم الحل
                        </button>
                    ` : ''}
                </div>
            `;
            
            contentData.appendChild(homeworkCard);
        });
        
        document.querySelectorAll('.submit-homework-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const homeworkId = btn.getAttribute('data-homework-id');
                const homeworkTitle = btn.getAttribute('data-homework-title');
                showSubmissionForm(homeworkId, homeworkTitle);
            });
        });
        
    } catch (error) {
        console.error('Error loading homework:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الواجبات</div>';
    }
}

// Show my submissions
async function showMySubmissions() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `homework_submissions/${currentUser.id}`));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = '<div class="no-content">لم تقم بتسليم أي واجب بعد</div>';
            return;
        }
        
        const submissions = snapshot.val();
        const submissionsArray = Object.entries(submissions).map(([id, sub]) => ({ id, ...sub }));
        
        submissionsArray.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
        
        contentData.innerHTML = '';
        
        submissionsArray.forEach(sub => {
            const submissionCard = document.createElement('div');
            submissionCard.className = 'submission-card';
            
            const statusClass = sub.status === 'تمت المراجعة' ? 'status-reviewed' : 'status-pending';
            
            submissionCard.innerHTML = `
                <h4 class="submission-title">${sub.homeworkTitle}</h4>
                <div class="submission-meta">
                    <span><i class="far fa-calendar"></i> تاريخ التسليم: ${new Date(sub.submittedAt).toLocaleDateString('ar-EG')}</span>
                    <span class="status-badge ${statusClass}">${sub.status || 'قيد المراجعة'}</span>
                </div>
                ${sub.notes ? `<p style="color: #9CA3AF; margin-bottom: 10px;">ملاحظاتي: ${sub.notes}</p>` : ''}
                <div style="display: flex; gap: 10px;">
                    <button class="btn-small btn" onclick="viewSubmission('${sub.id}')">
                        <i class="fas fa-eye"></i> عرض التفاصيل
                    </button>
                    ${sub.imageUrl ? `
                        <button class="btn-small btn" onclick="viewImage('${sub.imageUrl}')">
                            <i class="fas fa-image"></i> عرض الصورة
                        </button>
                    ` : ''}
                </div>
            `;
            
            contentData.appendChild(submissionCard);
        });
        
        // Make viewSubmission available globally
        window.viewSubmission = viewSubmission;
        window.viewImage = viewImage;
        
    } catch (error) {
        console.error('Error loading submissions:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الحلول</div>';
    }
}

// Show parent submissions
async function showParentSubmissions() {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `homework_submissions/${currentUser.studentId}`));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = '<div class="no-content">لم يقم الطالب بتسليم أي واجب بعد</div>';
            return;
        }
        
        const submissions = snapshot.val();
        const submissionsArray = Object.entries(submissions).map(([id, sub]) => ({ id, ...sub }));
        
        submissionsArray.sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
        
        contentData.innerHTML = '';
        
        submissionsArray.forEach(sub => {
            const submissionCard = document.createElement('div');
            submissionCard.className = 'submission-card';
            
            const statusClass = sub.status === 'تمت المراجعة' ? 'status-reviewed' : 'status-pending';
            
            submissionCard.innerHTML = `
                <h4 class="submission-title">${sub.homeworkTitle}</h4>
                <div class="submission-meta">
                    <span><i class="far fa-calendar"></i> تاريخ التسليم: ${new Date(sub.submittedAt).toLocaleDateString('ar-EG')}</span>
                    <span class="status-badge ${statusClass}">${sub.status || 'قيد المراجعة'}</span>
                </div>
                ${sub.notes ? `<p style="color: #9CA3AF; margin-bottom: 10px;">ملاحظات الطالب: ${sub.notes}</p>` : ''}
                <div style="display: flex; gap: 10px;">
                    ${sub.imageUrl ? `
                        <button class="btn-small btn" onclick="viewImage('${sub.imageUrl}')">
                            <i class="fas fa-image"></i> عرض الصورة
                        </button>
                    ` : ''}
                </div>
            `;
            
            contentData.appendChild(submissionCard);
        });
        
        window.viewImage = viewImage;
        
    } catch (error) {
        console.error('Error loading parent submissions:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الحلول</div>';
    }
}

// Show submission form
function showSubmissionForm(homeworkId, homeworkTitle) {
    submissionModalTitle.textContent = 'تسليم الواجب';
    submissionForm.style.display = 'block';
    submissionDetails.style.display = 'none';
    submissionHomeworkTitle.value = homeworkTitle;
    submissionNotes.value = '';
    submissionImage.value = '';
    submissionImagePreview.style.display = 'none';
    
    submitHomeworkBtn.onclick = async () => {
        await submitHomework(homeworkId);
    };
    
    submissionModal.classList.add('active');
}

// Submit homework
async function submitHomework(homeworkId) {
    const notes = submissionNotes.value.trim();
    const imageFile = submissionImage.files[0];
    
    if (!imageFile) {
        alert('يرجى رفع صورة الحل');
        return;
    }
    
    if (!imageFile.type.startsWith('image/')) {
        alert('يرجى رفع صورة فقط');
        return;
    }
    
    if (imageFile.size > 2 * 1024 * 1024) {
        alert('حجم الصورة كبير جداً. الحد الأقصى 2MB');
        return;
    }
    
    submitHomeworkBtn.disabled = true;
    submitHomeworkBtn.textContent = 'جاري التسليم...';
    
    try {
        const reader = new FileReader();
        reader.onload = async function(e) {
            const submissionId = Date.now().toString();
            
            const submission = {
                homeworkId: homeworkId,
                homeworkTitle: submissionHomeworkTitle.value,
                notes: notes,
                imageUrl: e.target.result,
                submittedAt: Date.now(),
                studentId: currentUser.id,
                studentName: currentUser.fullName,
                studentGrade: currentUser.grade,
                status: 'قيد المراجعة'
            };
            
            await set(ref(database, `homework_submissions/${currentUser.id}/${submissionId}`), submission);
            
            alert('تم تسليم الواجب بنجاح');
            submissionModal.classList.remove('active');
            
            showSection('mySubmissions');
        };
        reader.readAsDataURL(imageFile);
        
    } catch (error) {
        console.error('Error submitting homework:', error);
        alert('حدث خطأ في تسليم الواجب');
    } finally {
        submitHomeworkBtn.disabled = false;
        submitHomeworkBtn.textContent = 'تسليم الواجب';
    }
}

// View submission
async function viewSubmission(submissionId) {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `homework_submissions/${currentUser.id}/${submissionId}`));
        
        if (!snapshot.exists()) {
            alert('البيانات غير موجودة');
            return;
        }
        
        const submission = snapshot.val();
        
        submissionModalTitle.textContent = 'تفاصيل الحل';
        submissionForm.style.display = 'none';
        submissionDetails.style.display = 'block';
        
        let detailsHTML = `
            <div style="margin-bottom: 20px;">
                <div style="background-color: var(--dark-gray); padding: 20px; border-radius: 10px;">
                    <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                        <div><strong>الواجب:</strong> ${submission.homeworkTitle}</div>
                        <div><strong>تاريخ التسليم:</strong> ${new Date(submission.submittedAt).toLocaleDateString('ar-EG')}</div>
                    </div>
                    <div style="margin-bottom: 10px;">
                        <strong>الحالة:</strong> 
                        <span class="status-badge ${submission.status === 'تمت المراجعة' ? 'status-reviewed' : 'status-pending'}">
                            ${submission.status || 'قيد المراجعة'}
                        </span>
                    </div>
                    ${submission.notes ? `<div><strong>ملاحظاتي:</strong> ${submission.notes}</div>` : ''}
        `;
        
        if (submission.imageUrl) {
            detailsHTML += `
                <div style="margin-top: 15px;">
                    <strong>صورة الحل:</strong>
                    <div>
                        <img src="${submission.imageUrl}" class="image-preview" onclick="viewImage('${submission.imageUrl}')">
                    </div>
                </div>
            `;
        }
        
        detailsHTML += '</div></div>';
        submissionDetailsCard.innerHTML = detailsHTML;
        
        // Load comments
        const commentsSnapshot = await get(child(dbRef, `homework_comments/${currentUser.id}/${submissionId}`));
        
        if (commentsSnapshot.exists()) {
            const comments = commentsSnapshot.val();
            const sortedComments = Object.entries(comments)
                .sort((a, b) => a[1].timestamp - b[1].timestamp);
            
            submissionCommentsList.innerHTML = sortedComments.map(([id, comment]) => `
                <div class="comment-item">
                    <div class="comment-teacher">${comment.teacherName || 'معلم'}</div>
                    <div class="comment-text">${comment.text}</div>
                    <div class="comment-time">${new Date(comment.timestamp).toLocaleString('ar-EG')}</div>
                </div>
            `).join('');
        } else {
            submissionCommentsList.innerHTML = '<p style="color: #9CA3AF;">لا توجد تعليقات بعد</p>';
        }
        
        submissionModal.classList.add('active');
        
    } catch (error) {
        console.error('Error loading submission:', error);
    }
}

// Show chat
function showChat() {
    if (!currentTeacherId) {
        loadTeacherId().then(() => {
            if (currentTeacherId) {
                chatModal.classList.add('active');
                loadChat(currentTeacherId);
            } else {
                alert('لا يوجد معلم متاح حالياً');
                contentData.innerHTML = '<div class="no-content">لا يوجد معلم متاح حالياً</div>';
            }
        });
    } else {
        chatModal.classList.add('active');
        loadChat(currentTeacherId);
    }
}

// Load chat
function loadChat(teacherId) {
    const chatId = getChatId(currentUser.id, teacherId);
    
    if (chatListener) {
        chatListener();
    }
    
    // Get teacher info
    get(child(ref(database), `users/${teacherId}`)).then(snapshot => {
        if (snapshot.exists()) {
            const teacher = snapshot.val();
            chatTeacherName.textContent = teacher.name || 'المعلم';
            chatTeacherAvatar.textContent = (teacher.name || 'م').charAt(0);
        }
    });
    
    const messagesRef = ref(database, `chats/${chatId}`);
    chatListener = onValue(messagesRef, (snapshot) => {
        if (snapshot.exists()) {
            const messages = Object.entries(snapshot.val())
                .sort((a, b) => a[1].timestamp - b[1].timestamp);
            
            chatMessages.innerHTML = messages.map(([id, msg]) => {
                const sender = msg.sender === 'student' ? (currentUser.role === 'student' ? 'أنت' : 'الطالب') : 'المعلم';
                return `
                    <div class="message ${msg.sender === 'student' ? 'message-student' : 'message-teacher'}">
                        <div class="message-content">
                            ${msg.text || ''}
                            ${msg.imageUrl ? `
                                <img src="${msg.imageUrl}" class="message-image" onclick="viewImage('${msg.imageUrl}')">
                            ` : ''}
                        </div>
                        <div class="message-time">${new Date(msg.timestamp).toLocaleTimeString('ar-EG')}</div>
                    </div>
                `;
            }).join('');
            
            chatMessages.scrollTop = chatMessages.scrollHeight;
            
            messages.forEach(([id, msg]) => {
                if (msg.sender === 'teacher' && !msg.read) {
                    update(ref(database, `chats/${chatId}/${id}`), { read: true });
                }
            });
        } else {
            chatMessages.innerHTML = '<div style="text-align: center; color: #9CA3AF; padding: 20px;">لا توجد رسائل بعد</div>';
        }
    });
}

// Get chat ID
function getChatId(studentId, teacherId) {
    return [studentId, teacherId].sort().join('_');
}

// Send chat message
sendChatBtn.addEventListener('click', sendChatMessage);

chatMessageInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        sendChatMessage();
    }
});

async function sendChatMessage() {
    const message = chatMessageInput.value.trim();
    
    if (!message || !currentTeacherId) return;
    
    const chatId = getChatId(currentUser.id, currentTeacherId);
    const messageId = Date.now().toString();
    
    try {
        await set(ref(database, `chats/${chatId}/${messageId}`), {
            text: message,
            sender: currentUser.role === 'student' ? 'student' : 'parent',
            timestamp: Date.now(),
            read: false
        });
        
        chatMessageInput.value = '';
        
    } catch (error) {
        console.error('Error sending message:', error);
        alert('حدث خطأ في إرسال الرسالة');
    }
}

// Handle chat file input
chatFileInput.addEventListener('change', async function(e) {
    const file = e.target.files[0];
    if (!file || !currentTeacherId) return;
    
    if (!file.type.startsWith('image/')) {
        alert('يرجى اختيار صورة فقط');
        return;
    }
    
    if (file.size > 2 * 1024 * 1024) {
        alert('حجم الصورة كبير جداً. الحد الأقصى 2MB');
        return;
    }
    
    try {
        const reader = new FileReader();
        reader.onload = async function(event) {
            const chatId = getChatId(currentUser.id, currentTeacherId);
            const messageId = Date.now().toString();
            
            await set(ref(database, `chats/${chatId}/${messageId}`), {
                imageUrl: event.target.result,
                sender: currentUser.role === 'student' ? 'student' : 'parent',
                timestamp: Date.now(),
                read: false
            });
        };
        reader.readAsDataURL(file);
        
    } catch (error) {
        console.error('Error sending image:', error);
        alert('حدث خطأ في إرسال الصورة');
    }
});

// Show video in modal
function showVideoInModal(videoId, videoUrl, videoTitle, videoDesc, videoDate, videoTeacher, videoSubject) {
    currentVideoId = videoId;
    
    videoModalTitle.textContent = videoTitle;
    videoModalDesc.textContent = videoDesc;
    videoModalDate.textContent = `تاريخ النشر: ${videoDate}`;
    videoModalTeacher.textContent = `المعلم: ${videoTeacher}`;
    videoModalSubject.textContent = `المادة: ${videoSubject}`;
    
    // Reset progress
    videoProgressContainer.style.display = 'none';
    videoWatchStatus.innerHTML = '';
    attendanceButtonContainer.innerHTML = '';
    confirmButtonShown = false;
    
    if (sixMinutesTimer) {
        clearTimeout(sixMinutesTimer);
        sixMinutesTimer = null;
    }
    
    // Clear previous content
    videoPlayerContainer.innerHTML = '';
    
    // Check if it's a YouTube link
    if (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be')) {
        // Extract YouTube video ID
        let extractedVideoId = '';
        if (videoUrl.includes('youtube.com/watch?v=')) {
            extractedVideoId = videoUrl.split('v=')[1];
            const ampersandPosition = extractedVideoId.indexOf('&');
            if (ampersandPosition !== -1) {
                extractedVideoId = extractedVideoId.substring(0, ampersandPosition);
            }
        } else if (videoUrl.includes('youtu.be/')) {
            extractedVideoId = videoUrl.split('youtu.be/')[1];
        }
        
        if (extractedVideoId) {
            // Create YouTube iframe
            const iframe = document.createElement('iframe');
            iframe.className = 'video-player';
            iframe.src = `https://www.youtube.com/embed/${extractedVideoId}?autoplay=1&enablejsapi=1`;
            iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
            iframe.allowFullscreen = true;
            videoPlayerContainer.appendChild(iframe);
            
            videoWatchStatus.innerHTML = '<span class="video-not-watched"><i class="fas fa-info-circle"></i> سيظهر زر تأكيد الحضور بعد 6 دقائق من المشاهدة</span>';
            
            // Start timer for YouTube videos
            startSixMinutesTimer(videoId, videoTitle, videoSubject, videoUrl);
        } else {
            // Fallback to direct link
            videoPlayerContainer.innerHTML = `
                <div class="youtube-placeholder">
                    <i class="fab fa-youtube"></i>
                    <p>هذا الفيديو على YouTube</p>
                    <div class="timer-text">سيظهر زر تأكيد الحضور بعد 6 دقائق من فتح الرابط</div>
                </div>
            `;
            
            // Start timer for YouTube link
            startSixMinutesTimer(videoId, videoTitle, videoSubject, videoUrl);
        }
    } else {
        // For direct video files
        const video = document.createElement('video');
        video.className = 'video-player';
        video.controls = true;
        video.autoplay = true;
        
        const source = document.createElement('source');
        source.src = videoUrl;
        source.type = 'video/mp4';
        
        video.appendChild(source);
        videoPlayerContainer.appendChild(video);
        
        // Set up tracking for direct videos
        currentVideoElement = video;
        videoProgressContainer.style.display = 'block';
        startVideoTracking(videoId, video, videoTitle, videoSubject);
    }
    
    videoModal.classList.add('active');
}

// Start 6 minutes timer for attendance confirmation
function startSixMinutesTimer(videoId, videoTitle, videoSubject, videoUrl) {
    if (attendanceRecorded[videoId]) {
        videoWatchStatus.innerHTML = '<span class="video-watched"><i class="fas fa-check-circle"></i> تم تسجيل حضورك مسبقاً ✓</span>';
        return;
    }
    
    // Show initial message
    videoWatchStatus.innerHTML = '<span class="video-not-watched"><i class="fas fa-hourglass-half"></i> يرجى الانتظار 6 دقائق لتأكيد الحضور...</span>';
    
    // Start 6 minutes timer
    sixMinutesTimer = setTimeout(() => {
        if (!attendanceRecorded[videoId] && !confirmButtonShown) {
            confirmButtonShown = true;
            
            // Create confirmation button
            const confirmButton = document.createElement('button');
            confirmButton.className = 'confirm-attendance-btn';
            confirmButton.innerHTML = '<i class="fas fa-check-circle"></i> تأكيد الحضور (تمت المشاهدة)';
            
            confirmButton.onclick = async () => {
                await recordAttendanceWithConfirmation(videoId, videoTitle, videoSubject, videoUrl);
            };
            
            attendanceButtonContainer.innerHTML = '';
            attendanceButtonContainer.appendChild(confirmButton);
            
            videoWatchStatus.innerHTML = '<span class="video-watched"><i class="fas fa-bell"></i> اضغط على الزر لتأكيد حضورك ✓</span>';
        }
    }, 6 * 60 * 1000); // 6 minutes in milliseconds
}

// Record attendance with confirmation
async function recordAttendanceWithConfirmation(videoId, videoTitle, videoSubject, videoUrl) {
    if (!currentUser || currentUser.role !== 'student') return;
    
    if (attendanceRecorded[videoId]) {
        alert('تم تسجيل حضورك مسبقاً');
        return;
    }
    
    try {
        // Get current time
        const now = new Date();
        const dateStr = now.toISOString().split('T')[0];
        const timeStr = now.toLocaleTimeString('ar-EG');
        
        // Record attendance
        const attendanceId = `${dateStr}_video_${videoId}`;
        const attendanceRef = ref(database, `attendance/${currentUser.id}/${attendanceId}`);
        
        await set(attendanceRef, {
            date: dateStr,
            time: timeStr,
            subject: videoSubject || 'فيديو تعليمي',
            status: 'حاضر',
            notes: `✅ تمت المشاهدة - فيديو: ${videoTitle}`,
            recordedBy: 'نظام تلقائي',
            recordedAt: Date.now(),
            videoId: videoId,
            videoTitle: videoTitle,
            watchDuration: '6 دقائق',
            confirmedByStudent: true,
            confirmationTime: Date.now()
        });
        
        // Record video attendance
        const videoAttendanceRef = ref(database, `video_attendance/${currentUser.id}/${videoId}`);
        await set(videoAttendanceRef, {
            videoId: videoId,
            videoTitle: videoTitle,
            watchedAt: Date.now(),
            studentId: currentUser.id,
            studentName: currentUser.fullName,
            confirmed: true,
            watchDuration: '6 دقائق'
        });
        
        // Update local state
        attendanceRecorded[videoId] = true;
        if (!videoAttendance) videoAttendance = {};
        videoAttendance[videoId] = true;
        
        // Update UI
        videoWatchStatus.innerHTML = '<span class="video-watched"><i class="fas fa-check-circle"></i> ✅ تم تسجيل حضورك بنجاح - تمت المشاهدة</span>';
        attendanceButtonContainer.innerHTML = '';
        
        showSuccess('✅ تم تسجيل حضورك بنجاح');
        
        // Close modal after 2 seconds
        setTimeout(() => {
            videoModal.classList.remove('active');
            videoPlayerContainer.innerHTML = '';
            
            // Refresh videos to update status
            if (currentUser.role === 'student') {
                showVideos();
            }
        }, 2000);
        
    } catch (error) {
        console.error('Error recording attendance:', error);
        alert('حدث خطأ في تسجيل الحضور');
    }
}

// Record YouTube attendance (legacy support)
window.recordYouTubeAttendance = async function(videoId, videoTitle, videoSubject) {
    if (!currentUser || currentUser.role !== 'student') return;
    
    // Check if already recorded
    if (attendanceRecorded[videoId]) {
        alert('تم تسجيل حضورك لهذا الفيديو مسبقاً');
        return;
    }
    
    try {
        // Record attendance
        const attendanceId = `${new Date().toISOString().split('T')[0]}_video_${videoId}`;
        const attendanceRef = ref(database, `attendance/${currentUser.id}/${attendanceId}`);
        
        await set(attendanceRef, {
            date: new Date().toISOString().split('T')[0],
            subject: videoSubject || 'فيديو تعليمي',
            status: 'حاضر',
            notes: `✅ تمت المشاهدة - فيديو: ${videoTitle}`,
            recordedBy: 'نظام تلقائي',
            recordedAt: Date.now(),
            videoId: videoId,
            videoTitle: videoTitle,
            watchPercentage: 100,
            confirmedByStudent: true
        });
        
        // Record video attendance
        const videoAttendanceRef = ref(database, `video_attendance/${currentUser.id}/${videoId}`);
        await set(videoAttendanceRef, {
            videoId: videoId,
            videoTitle: videoTitle,
            watchedAt: Date.now(),
            studentId: currentUser.id,
            studentName: currentUser.fullName,
            confirmed: true
        });
        
        // Update local state
        attendanceRecorded[videoId] = true;
        if (!videoAttendance) videoAttendance = {};
        videoAttendance[videoId] = true;
        
        alert('✅ تم تسجيل حضورك بنجاح - تمت المشاهدة');
        
        // Close modal if open
        videoModal.classList.remove('active');
        
        // Refresh videos to update status
        if (currentUser.role === 'student') {
            showVideos();
        }
        
    } catch (error) {
        console.error('Error recording YouTube attendance:', error);
        alert('حدث خطأ في تسجيل الحضور');
    }
};

// Start tracking video watch for direct videos
function startVideoTracking(videoId, videoElement, videoTitle, videoSubject) {
    if (videoWatchTimer) {
        clearInterval(videoWatchTimer);
    }
    
    videoWatchStartTime = Date.now();
    videoWatchedPercentage = 0;
    videoWatchDuration = 0;
    confirmButtonShown = false;
    
    if (attendanceRecorded[videoId]) {
        videoWatchStatus.innerHTML = '<span class="video-watched"><i class="fas fa-check-circle"></i> تم تسجيل حضورك مسبقاً ✓</span>';
        return;
    }
    
    // Show initial message
    videoWatchStatus.innerHTML = '<span class="video-not-watched"><i class="fas fa-hourglass-half"></i> سيظهر زر تأكيد الحضور بعد 6 دقائق من المشاهدة</span>';
    
    // Start 6 minutes timer
    sixMinutesTimer = setTimeout(() => {
        if (!attendanceRecorded[videoId] && !confirmButtonShown) {
            confirmButtonShown = true;
            
            // Create confirmation button
            const confirmButton = document.createElement('button');
            confirmButton.className = 'confirm-attendance-btn';
            confirmButton.innerHTML = '<i class="fas fa-check-circle"></i> تأكيد الحضور (تمت المشاهدة)';
            
            confirmButton.onclick = async () => {
                await recordAttendanceWithConfirmation(videoId, videoTitle, videoSubject, videoElement.src);
            };
            
            attendanceButtonContainer.innerHTML = '';
            attendanceButtonContainer.appendChild(confirmButton);
            
            videoWatchStatus.innerHTML = '<span class="video-watched"><i class="fas fa-bell"></i> اضغط على الزر لتأكيد حضورك ✓</span>';
        }
    }, 6 * 60 * 1000); // 6 minutes in milliseconds
    
    // Update progress bar every second
    videoWatchTimer = setInterval(() => {
        if (videoElement.duration) {
            const currentTime = videoElement.currentTime;
            const duration = videoElement.duration;
            const percentage = (currentTime / duration) * 100;
            
            videoWatchedPercentage = percentage;
            videoWatchDuration = currentTime;
            videoProgressBar.style.width = `${percentage}%`;
            
            // Record partial watch
            recordPartialVideoWatch(videoId, percentage);
        }
    }, 1000);
}

// Record partial video watch
async function recordPartialVideoWatch(videoId, percentage) {
    if (!currentUser || currentUser.role !== 'student') return;
    
    try {
        const watchingRef = ref(database, `video_watching/${currentUser.id}/${videoId}`);
        await set(watchingRef, {
            videoId: videoId,
            percentage: Math.round(percentage),
            watchedAt: Date.now(),
            studentId: currentUser.id,
            studentName: currentUser.fullName
        });
        
        if (!watchedVideos) watchedVideos = {};
        watchedVideos[videoId] = true;
        
    } catch (error) {
        console.error('Error recording video watch:', error);
    }
}

// Show attendance
async function showAttendance() {
    const studentId = currentUser.role === 'student' ? currentUser.id : currentUser.studentId;
    const studentName = currentUser.role === 'student' ? currentUser.fullName : currentUser.studentName;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `attendance/${studentId}`));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = `
                <div class="student-info-card">
                    <h4><i class="fas fa-user-graduate"></i> الطالب: ${studentName}</h4>
                </div>
                <div class="no-content">لا توجد بيانات حضور وغياب متاحة</div>
            `;
            return;
        }
        
        const attendanceData = snapshot.val();
        
        const sortedEntries = Object.entries(attendanceData)
            .sort(([,a], [,b]) => new Date(b.recordedAt || 0) - new Date(a.recordedAt || 0));
        
        let tableHTML = `
            <div class="student-info-card">
                <h4><i class="fas fa-user-graduate"></i> الطالب: ${studentName}</h4>
                <p>إجمالي أيام الحضور: ${sortedEntries.filter(([,r]) => r.status === 'حاضر').length}</p>
                <p>إجمالي أيام الغياب: ${sortedEntries.filter(([,r]) => r.status === 'غائب').length}</p>
            </div>
            <div class="attendance-container">
                <table class="attendance-table">
                    <thead>
                        <tr>
                            <th>التاريخ</th>
                            <th>المادة/النشاط</th>
                            <th>الحالة</th>
                            <th>ملاحظات</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        sortedEntries.forEach(([id, record]) => {
            const statusClass = record.status === 'حاضر' ? 'present' : 'absent';
            const statusIcon = record.status === 'حاضر' ? 'fa-check-circle' : 'fa-times-circle';
            const date = record.date || new Date(record.recordedAt || 0).toLocaleDateString('ar-EG');
            
            // Add special indicator for confirmed video attendance
            let notes = record.notes || '-';
            if (record.videoTitle && record.confirmedByStudent) {
                notes = `✅ تمت المشاهدة - ${notes}`;
            }
            
            tableHTML += `
                <tr>
                    <td>${date}</td>
                    <td>${record.subject || 'غير محدد'} ${record.videoTitle ? `<br><small>${record.videoTitle}</small>` : ''}</td>
                    <td class="${statusClass}"><i class="fas ${statusIcon}"></i> ${record.status}</td>
                    <td>${notes}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table></div>';
        contentData.innerHTML = tableHTML;
        
    } catch (error) {
        console.error('Error loading attendance:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل بيانات الحضور والغياب</div>';
    }
}

// Show grades
async function showGrades() {
    const studentId = currentUser.role === 'student' ? currentUser.id : currentUser.studentId;
    const studentName = currentUser.role === 'student' ? currentUser.fullName : currentUser.studentName;
    
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `grades/${studentId}`));
        
        if (!snapshot.exists()) {
            contentData.innerHTML = `
                <div class="student-info-card">
                    <h4><i class="fas fa-user-graduate"></i> الطالب: ${studentName}</h4>
                </div>
                <div class="no-content">لا توجد درجات متاحة حالياً</div>
            `;
            return;
        }
        
        const gradesData = snapshot.val();
        
        const sortedEntries = Object.entries(gradesData)
            .sort(([,a], [,b]) => new Date(b.submittedAt || 0) - new Date(a.submittedAt || 0));
        
        let tableHTML = `
            <div class="student-info-card">
                <h4><i class="fas fa-user-graduate"></i> الطالب: ${studentName}</h4>
            </div>
            <div class="grades-container">
                <table class="grades-table">
                    <thead>
                        <tr>
                            <th>الامتحان</th>
                            <th>المادة</th>
                            <th>الدرجة</th>
                            <th>النسبة</th>
                            <th>التاريخ</th>
                            <th>النتيجة</th>
                        </tr>
                    </thead>
                    <tbody>
        `;
        
        sortedEntries.forEach(([examId, examResult]) => {
            const examDate = new Date(examResult.submittedAt);
            const percentage = examResult.percentage || 0;
            const isPassed = percentage >= 50;
            
            tableHTML += `
                <tr>
                    <td><strong>${examResult.examTitle || 'امتحان'}</strong></td>
                    <td>${examResult.subject || 'غير محدد'}</td>
                    <td class="grade-score">${examResult.score || 0} / ${examResult.total || 0}</td>
                    <td><span class="grade-percentage ${isPassed ? 'grade-pass' : 'grade-fail'}">${percentage}%</span></td>
                    <td>${examDate.toLocaleDateString('ar-EG')}</td>
                    <td><span class="grade-percentage ${isPassed ? 'grade-pass' : 'grade-fail'}">${isPassed ? 'ناجح' : 'راسب'}</span></td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table></div>';
        contentData.innerHTML = tableHTML;
        
    } catch (error) {
        console.error('Error loading grades:', error);
        contentData.innerHTML = '<div class="no-content">حدث خطأ في تحميل الدرجات</div>';
    }
}

// Show student info for parent
function showStudentInfo() {
    if (!currentStudentData) {
        contentData.innerHTML = '<div class="no-content">لا توجد معلومات متاحة</div>';
        return;
    }
    
    const gradeText = getGradeText(currentStudentData.grade);
    
    const infoHTML = `
        <div style="padding: 20px;">
            <div style="display: flex; align-items: center; gap: 20px; margin-bottom: 30px;">
                <div style="width: 80px; height: 80px; background: var(--gradient); border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 2rem; font-weight: bold; color: white; box-shadow: 0 5px 15px rgba(16,185,129,0.3);">
                    ${currentStudentData.fullName ? currentStudentData.fullName.charAt(0) : 'ط'}
                </div>
                <div>
                    <h3 style="color: var(--primary-green); margin-bottom: 5px;">${currentStudentData.fullName || 'غير معروف'}</h3>
                    <p style="color: #9CA3AF;">${gradeText}</p>
                </div>
            </div>
            
            <div style="display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 20px;">
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fas fa-user"></i> الاسم الكامل</h4>
                    <p>${currentStudentData.fullName || 'غير معروف'}</p>
                </div>
                
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fas fa-qrcode"></i> كود الطالب</h4>
                    <p><code style="background: var(--dark-gray); padding: 5px 10px; border-radius: 5px;">${currentUser.studentId}</code></p>
                </div>
                
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fab fa-whatsapp"></i> رقم الواتساب</h4>
                    <p>${currentStudentData.whatsappNumber || 'غير محدد'}</p>
                </div>
                
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fas fa-graduation-cap"></i> الصف الدراسي</h4>
                    <p>${gradeText}</p>
                </div>
                
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fas fa-calendar-alt"></i> تاريخ التسجيل</h4>
                    <p>${currentStudentData.registeredAt ? new Date(currentStudentData.registeredAt).toLocaleDateString('ar-EG') : 'غير محدد'}</p>
                </div>
                
                <div style="background: linear-gradient(135deg, var(--light-gray) 0%, #2D3748 100%); padding: 20px; border-radius: 15px;">
                    <h4 style="color: var(--primary-green); margin-bottom: 10px;"><i class="fas fa-users"></i> كود ولي الأمر</h4>
                    <p>${currentStudentData.parentCode ? `<code style="background: var(--dark-gray); padding: 5px 10px; border-radius: 5px;">${currentStudentData.parentCode}</code>` : 'غير مرتبط'}</p>
                </div>
            </div>
        </div>
    `;
    
    contentData.innerHTML = infoHTML;
}

// Start exam with timer
async function startExam(examId) {
    try {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, `exams/${examId}`));
        
        if (!snapshot.exists()) {
            alert('الامتحان غير موجود');
            return;
        }
        
        currentExam = snapshot.val();
        currentExam.id = examId;
        
        if (isExamExpired(currentExam)) {
            alert('هذا الامتحان منتهي الصلاحية');
            return;
        }
        
        const gradeSnapshot = await get(child(dbRef, `grades/${currentUser.id}/${examId}`));
        if (gradeSnapshot.exists()) {
            alert('لقد أديت هذا الامتحان من قبل ولا يمكن إعادته');
            return;
        }
        
        examAnswers = {};
        
        const duration = (currentExam.duration || 60) * 60 * 1000;
        examEndTime = Date.now() + duration;
        
        document.getElementById('examModalTitle').textContent = currentExam.title;
        showExamQuestions();
        examModal.classList.add('active');
        
        startExamTimer();
        
    } catch (error) {
        console.error('Error loading exam:', error);
        alert('حدث خطأ في تحميل الامتحان');
    }
}

// Start exam timer
function startExamTimer() {
    if (examTimer) clearInterval(examTimer);
    
    examTimer = setInterval(() => {
        const now = Date.now();
        const timeLeft = examEndTime - now;
        
        if (timeLeft <= 0) {
            clearInterval(examTimer);
            autoSubmitExam();
            return;
        }
        
        const minutes = Math.floor(timeLeft / 60000);
        const seconds = Math.floor((timeLeft % 60000) / 1000);
        timerDisplay.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        
        timerDisplay.classList.remove('timer-warning', 'timer-danger');
        if (timeLeft < 300000) {
            timerDisplay.classList.add('timer-danger');
        } else if (timeLeft < 600000) {
            timerDisplay.classList.add('timer-warning');
        }
    }, 1000);
}

// Auto submit exam when time is up
function autoSubmitExam() {
    alert('انتهى الوقت المحدد للامتحان. سيتم تسليم الإجابات تلقائياً.');
    submitExam(true);
}

// Show exam questions
function showExamQuestions() {
    examQuestions.innerHTML = '';
    
    if (!currentExam.questions || currentExam.questions.length === 0) {
        examQuestions.innerHTML = '<div class="no-content">لا توجد أسئلة في هذا الامتحان</div>';
        return;
    }
    
    currentExam.questions.forEach((question, index) => {
        const questionDiv = document.createElement('div');
        questionDiv.className = 'question';
        
        let imageHTML = '';
        if (question.imageUrl || question.imageData) {
            const imageSrc = question.imageUrl || question.imageData;
            imageHTML = `
                <div class="question-image-container">
                    <img src="${imageSrc}" 
                         alt="صورة السؤال ${index + 1}" 
                         class="question-image"
                         data-image-index="${index}">
                    <p style="color: var(--light-green); margin-top: 5px; font-size: 0.9rem;">
                        <i class="fas fa-image"></i> اضغط على الصورة للتكبير
                    </p>
                </div>
            `;
        }
        
        questionDiv.innerHTML = `
            <h4 class="question-text">${index + 1}. ${question.text}</h4>
            ${imageHTML}
            <div class="options">
                ${question.options.map((option, optIndex) => `
                    <div class="option">
                        <input type="radio" id="q${index}_opt${optIndex}" name="q${index}" value="${optIndex}" class="option-input">
                        <label for="q${index}_opt${optIndex}" class="option-label">${option}</label>
                    </div>
                `).join('')}
            </div>
        `;
        
        examQuestions.appendChild(questionDiv);
        
        questionDiv.querySelectorAll('.option-input').forEach(input => {
            input.addEventListener('change', (e) => {
                examAnswers[index] = parseInt(e.target.value);
            });
        });
        
        const questionImage = questionDiv.querySelector('.question-image');
        if (questionImage) {
            questionImage.addEventListener('click', () => {
                const imageSrc = question.imageUrl || question.imageData;
                viewImage(imageSrc);
            });
        }
    });
}

// Show image modal
window.viewImage = function(imageUrl) {
    modalImage.src = imageUrl;
    modalImage.style.transform = 'scale(1)';
    imageModal.classList.add('active');
};

// Close image modal
closeImageModal.addEventListener('click', () => {
    imageModal.classList.remove('active');
});

// Zoom controls
let currentScale = 1;
const zoomStep = 0.2;

zoomInBtn.addEventListener('click', () => {
    currentScale += zoomStep;
    modalImage.style.transform = `scale(${currentScale})`;
});

zoomOutBtn.addEventListener('click', () => {
    if (currentScale > 0.5) {
        currentScale -= zoomStep;
        modalImage.style.transform = `scale(${currentScale})`;
    }
});

resetZoomBtn.addEventListener('click', () => {
    currentScale = 1;
    modalImage.style.transform = 'scale(1)';
});

imageModal.addEventListener('click', (e) => {
    if (e.target === imageModal) {
        imageModal.classList.remove('active');
    }
});

// Close video modal
closeVideoBtn.addEventListener('click', () => {
    videoModal.classList.remove('active');
    videoPlayerContainer.innerHTML = '';
    attendanceButtonContainer.innerHTML = '';
    if (videoWatchTimer) {
        clearInterval(videoWatchTimer);
        videoWatchTimer = null;
    }
    if (sixMinutesTimer) {
        clearTimeout(sixMinutesTimer);
        sixMinutesTimer = null;
    }
});

videoModal.addEventListener('click', (e) => {
    if (e.target === videoModal) {
        videoModal.classList.remove('active');
        videoPlayerContainer.innerHTML = '';
        attendanceButtonContainer.innerHTML = '';
        if (videoWatchTimer) {
            clearInterval(videoWatchTimer);
            videoWatchTimer = null;
        }
        if (sixMinutesTimer) {
            clearTimeout(sixMinutesTimer);
            sixMinutesTimer = null;
        }
    }
});

// Submit exam
async function submitExam(isAuto = false) {
    if (!isAuto) {
        const totalQuestions = currentExam.questions.length;
        const answeredQuestions = Object.keys(examAnswers).length;
        
        if (answeredQuestions < totalQuestions) {
            if (!confirm(`لقد أجبت على ${answeredQuestions} من أصل ${totalQuestions} سؤال. هل تريد التسليم الآن؟`)) {
                return;
            }
        }
    }
    
    let score = 0;
    currentExam.questions.forEach((question, index) => {
        if (examAnswers[index] === question.correctAnswer) {
            score++;
        }
    });
    
    const totalQuestions = currentExam.questions.length;
    const percentage = Math.round((score / totalQuestions) * 100);
    
    try {
        const resultRef = ref(database, `grades/${currentUser.id}/${currentExam.id}`);
        await set(resultRef, {
            examId: currentExam.id,
            examTitle: currentExam.title,
            subject: currentExam.subject || 'غير محدد',
            score: score,
            total: totalQuestions,
            percentage: percentage,
            submittedAt: Date.now(),
            studentId: currentUser.id,
            studentName: currentUser.fullName,
            studentGrade: currentUser.grade,
            answers: examAnswers,
            teacherId: currentExam.createdBy || 'غير معروف',
            autoSubmitted: isAuto
        });
        
        completedExams[currentExam.id] = {
            score: score,
            total: totalQuestions,
            percentage: percentage
        };
        
        examQuestions.innerHTML = `
            <div style="text-align: center; padding: 40px;">
                <h3 style="color: var(--primary-green); margin-bottom: 20px;">
                    <i class="fas fa-check-circle" style="font-size: 3rem;"></i>
                </h3>
                <h3 style="color: var(--primary-green); margin-bottom: 20px;">تم تسليم الامتحان بنجاح</h3>
                <div style="font-size: 3rem; color: var(--primary-green); font-weight: bold; margin: 20px 0;">
                    ${percentage}%
                </div>
                <p style="font-size: 1.2rem;">الإجابات الصحيحة: ${score} من ${totalQuestions}</p>
                <p style="color: #9CA3AF; margin-top: 10px;">المادة: ${currentExam.subject || 'غير محدد'}</p>
                <button class="btn" style="margin-top: 30px; width: auto;" id="closeExamModal">إغلاق</button>
            </div>
        `;
        
        submitExamBtn.style.display = 'none';
        
        if (examTimer) {
            clearInterval(examTimer);
            examTimer = null;
        }
        
        document.getElementById('closeExamModal').addEventListener('click', () => {
            examModal.classList.remove('active');
            submitExamBtn.style.display = 'block';
            showSection('grades');
        });
        
    } catch (error) {
        console.error('Error saving exam result:', error);
        alert('حدث خطأ في حفظ النتيجة');
    }
}

submitExamBtn.addEventListener('click', () => {
    submitExam(false);
});

// Close modal
closeModal.addEventListener('click', () => {
    if (Object.keys(examAnswers).length > 0) {
        if (!confirm('هل تريد إغلاق الامتحان؟ سيتم فقدان إجاباتك.')) {
            return;
        }
    }
    
    if (examTimer) {
        clearInterval(examTimer);
        examTimer = null;
    }
    
    examModal.classList.remove('active');
});

// Close submission modal
closeSubmissionModal.addEventListener('click', () => {
    submissionModal.classList.remove('active');
});

// Close chat modal
closeChatModal.addEventListener('click', () => {
    chatModal.classList.remove('active');
    if (chatListener) {
        chatListener();
        chatListener = null;
    }
});

// Submission image preview
submissionImage.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (file) {
        const reader = new FileReader();
        reader.onload = function(event) {
            previewSubmissionImage.src = event.target.result;
            submissionImagePreview.style.display = 'block';
        };
        reader.readAsDataURL(file);
    } else {
        submissionImagePreview.style.display = 'none';
    }
});

removeSubmissionImage.addEventListener('click', function() {
    submissionImage.value = '';
    submissionImagePreview.style.display = 'none';
});

// UI Helper functions
function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.add('show');
    setTimeout(() => {
        errorMessage.classList.remove('show');
    }, 5000);
}

function showSuccess(message) {
    successMessage.textContent = message;
    successMessage.classList.add('show');
    setTimeout(() => {
        successMessage.classList.remove('show');
    }, 3000);
}

function showLoading() {
    loading.classList.add('show');
}

function hideLoading() {
    loading.classList.remove('show');
}

// Initialize app
checkAuthState();