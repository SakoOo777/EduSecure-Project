const API_BASE_URL = 'http://localhost:5000/api';
let currentUser = null;
let currentLang = 'ar';

// --- Translations ---
const translations = {
    en: {
        login_title: "EduSecure", login_subtitle: "Secure Grade Management",
        username_label: "Username", password_label: "Password",
        login_btn: "Login Securely", nav_home: "Dashboard", nav_manage: "Manage Grades",
        nav_issue_cert: "Issue Certificates", nav_records: "Academic Record",
        nav_my_certs: "My Certificates", nav_audit: "Audit Log", nav_logout: "Logout",
        tbl_student: "Student", tbl_course: "Course", tbl_score: "Score", tbl_grade: "Grade",
        tbl_action: "Actions", btn_edit: "Edit", btn_add: "Add Grade", btn_issue: "Issue Cert",
        status_valid: "Valid", status_revoked: "Revoked"
    },
    ar: {
        login_title: "منصة إيدو سكيور", login_subtitle: "إدارة العلامات الموثقة",
        username_label: "اسم المستخدم", password_label: "كلمة المرور",
        login_btn: "تسجيل دخول آمن", nav_home: "الرئيسية", nav_manage: "إدارة الدرجات",
        nav_issue_cert: "إصدار الشهادات", nav_records: "السجل الأكاديمي",
        nav_my_certs: "شهاداتي", nav_audit: "سجل التدقيق", nav_logout: "خروج",
        tbl_student: "الطالب", tbl_course: "المادة", tbl_score: "الدرجة", tbl_grade: "التقدير",
        tbl_action: "إجراءات", btn_edit: "تعديل", btn_add: "إضافة درجة", btn_issue: "إصدار شهادة",
        status_valid: "سارية", status_revoked: "ملغاة"
    }
};

// --- Helper Functions ---
function getTxt(key) { return translations[currentLang][key] || key; }

function updatePageLanguage() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        el.innerText = getTxt(key);
    });
    document.getElementById('html-root').dir = currentLang === 'ar' ? 'rtl' : 'ltr';
    document.getElementById('lang-text').innerText = currentLang === 'ar' ? 'English' : 'العربية';
}

function showLoader(elementId) {
    document.getElementById(elementId).innerHTML = '<div style="text-align:center; padding:2rem;"><i class="fas fa-spinner fa-spin fa-2x"></i></div>';
}

// --- Main Tab Rendering ---
async function renderTab(tab) {
    const content = document.getElementById('content-area');
    document.getElementById('tab-title').innerText = document.querySelector(`.nav-item[data-tab="${tab}"] span`).innerText;
    
    // 1. Home
    if (tab === 'home') {
        content.innerHTML = `
            <div class="card" style="padding:2rem; text-align:center;">
                <h2>${currentLang === 'ar' ? 'مرحباً بك،' : 'Welcome,'} ${currentUser.name}</h2>
                <p style="color:#6b7280; margin-top:10px;">
                    ${currentUser.role === 'instructor' 
                        ? (currentLang === 'ar' ? 'يمكنك إدارة الدرجات وإصدار الشهادات من القائمة الجانبية.' : 'You can manage grades and issue certificates from the sidebar.') 
                        : (currentLang === 'ar' ? 'يمكنك الاطلاع على درجاتك وشهاداتك الموثقة من القائمة الجانبية.' : 'You can view your grades and verified certificates from the sidebar.')}
                </p>
            </div>`;
    } 
    
    // 2. Manage Grades (Instructor)
    else if (tab === 'manage-grades') {
        showLoader('content-area');
        try {
            const grades = await fetchAPI('/grades');
            // Fetch students & courses for the Add Modal
            const students = await fetchAPI('/students');
            const courses = await fetchAPI('/courses');
            populateSelects(students, courses);

            let html = `<button class="btn-primary" style="margin-bottom:1rem; width:auto;" onclick="openGradeModal()"><i class="fas fa-plus"></i> ${getTxt('btn_add')}</button>`;
            html += `<div class="card"><table><thead><tr>
                    <th>${getTxt('tbl_student')}</th><th>${getTxt('tbl_course')}</th><th>${getTxt('tbl_score')}</th><th>${getTxt('tbl_grade')}</th><th>${getTxt('tbl_action')}</th>
                </tr></thead><tbody>`;
            
            grades.forEach(g => {
                html += `<tr>
                    <td>${g.student_name}</td><td>${g.course_name}</td><td>${g.score}</td>
                    <td><span class="badge badge-success">${g.grade_letter}</span></td>
                    <td><button class="btn-primary" style="padding:0.4rem 0.8rem; font-size:0.8rem" onclick='openGradeModal(${JSON.stringify(g)})'>${getTxt('btn_edit')}</button></td>
                </tr>`;
            });
            content.innerHTML = html + `</tbody></table></div>`;
        } catch (e) { content.innerHTML = `<div class="error-msg">${e.message}</div>`; }
    } 

    // 3. My Grades (Student)
    else if (tab === 'my-grades') {
        showLoader('content-area');
        try {
            const grades = await fetchAPI(`/grades?student_id=${currentUser.id}`);
            let html = `<div class="card"><table><thead><tr>
                    <th>${getTxt('tbl_course')}</th><th>${getTxt('tbl_score')}</th><th>${getTxt('tbl_grade')}</th><th>${getTxt('tbl_student')}</th>
                </tr></thead><tbody>`;
            grades.forEach(g => {
                html += `<tr>
                    <td>${g.course_name}</td><td>${g.score}</td>
                    <td><span class="badge badge-success">${g.grade_letter}</span></td>
                    <td>${g.semester} - ${g.academic_year}</td>
                </tr>`;
            });
            content.innerHTML = html + `</tbody></table></div>`;
        } catch (e) { content.innerHTML = `<div class="error-msg">${e.message}</div>`; }
    }

    // 4. Issue Certificates (Instructor)
    else if (tab === 'issue-certs') {
        showLoader('content-area');
        try {
            // Get grades eligible for certification (e.g. Pass)
            const grades = await fetchAPI('/grades');
            const passedGrades = grades.filter(g => g.score >= 60); 

            let html = `<div class="card">
                <div style="padding:1rem; border-bottom:1px solid #eee;">
                    <h3>${currentLang==='ar'?'الطلاب المؤهلون (الناجحون)':'Eligible Students'}</h3>
                </div>
                <table><thead><tr>
                    <th>${getTxt('tbl_student')}</th><th>${getTxt('tbl_course')}</th><th>${getTxt('tbl_grade')}</th><th>${getTxt('tbl_action')}</th>
                </tr></thead><tbody>`;
            
            passedGrades.forEach(g => {
                html += `<tr>
                    <td>${g.student_name}</td><td>${g.course_name}</td><td>${g.grade_letter}</td>
                    <td><button class="btn-primary" style="background:var(--accent);" onclick="handleIssueCert(${g.student_id}, ${g.course_id}, '${g.student_name}', '${g.course_name}', ${g.score})">
                        <i class="fas fa-stamp"></i> ${getTxt('btn_issue')}
                    </button></td>
                </tr>`;
            });
            content.innerHTML = html + `</tbody></table></div>`;
        } catch (e) { content.innerHTML = `<div class="error-msg">${e.message}</div>`; }
    }

    // 5. My Certificates (Student)
    else if (tab === 'my-certs') {
        showLoader('content-area');
        try {
            const certs = await fetchAPI(`/certificates?student_id=${currentUser.id}`);
            let html = `<div class="card"><table><thead><tr>
                    <th>${getTxt('tbl_course')}</th><th>${getTxt('status_valid')}</th><th>Hash (SHA256)</th>
                </tr></thead><tbody>`;
            certs.forEach(c => {
                const status = !c.is_revoked ? `<span class="badge badge-success">${getTxt('status_valid')}</span>` : `<span class="badge badge-danger">${getTxt('status_revoked')}</span>`;
                html += `<tr>
                    <td>${c.course_name}</td>
                    <td>${status}</td>
                    <td style="font-family:monospace; font-size:0.8rem; color:#666;" title="${c.certificate_hash}">${c.certificate_hash.substring(0, 20)}...</td>
                </tr>`;
            });
            content.innerHTML = html + `</tbody></table></div>`;
        } catch (e) { content.innerHTML = `<div class="error-msg">${e.message}</div>`; }
    }

    // 6. Audit Log (All)
    else if (tab === 'audit') {
        showLoader('content-area');
        try {
            const logs = await fetchAPI('/audit');
            let html = `<div class="card"><table><thead><tr>
                    <th>Time</th><th>Action</th><th>User</th><th>Details</th>
                </tr></thead><tbody>`;
            logs.forEach(l => {
                html += `<tr>
                    <td>${new Date(l.action_date).toLocaleString()}</td>
                    <td><span class="badge badge-warning">${l.action_type}</span></td>
                    <td>${l.username}</td>
                    <td>${l.details}</td>
                </tr>`;
            });
            content.innerHTML = html + `</tbody></table></div>`;
        } catch (e) { content.innerHTML = `<div class="error-msg">${e.message}</div>`; }
    }
}

// --- Data Operations ---

async function fetchAPI(endpoint, options = {}) {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, options);
    const data = await res.json();
    if (!res.ok) throw new Error(data.message || data.error || 'Server Error');
    return data;
}

// 1. Issue Certificate Logic
async function handleIssueCert(studentId, courseId, sName, cName, score) {
    if(!confirm(currentLang==='ar' ? 'هل أنت متأكد من إصدار وتوقيع هذه الشهادة رقمياً؟' : 'Are you sure you want to digitally sign and issue this certificate?')) return;
    
    try {
        // Step 1: Generate Digital Signature
        const signRes = await fetchAPI('/certificates/sign', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({ name: sName, course: cName, score: score })
        });

        // Step 2: Store in DB
        const certContent = `CERTIFICATE OF COMPLETION\nStudent: ${sName}\nCourse: ${cName}\nGrade: ${score}\nDate: ${new Date().toISOString()}`;
        
        await fetchAPI('/certificates', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
                student_id: studentId,
                course_id: courseId,
                instructor_id: currentUser.id,
                certificate_content: certContent
            })
        });

        alert(currentLang==='ar' ? 'تم إصدار الشهادة بنجاح' : 'Certificate Issued Successfully');
        renderTab('issue-certs'); // Refresh
    } catch (e) {
        alert('Error: ' + e.message);
    }
}

// 2. Grade Modal Logic
function populateSelects(students, courses) {
    const sSelect = document.getElementById('grade-student');
    const cSelect = document.getElementById('grade-course');
    sSelect.innerHTML = students.map(s => `<option value="${s.student_id}">${s.full_name}</option>`).join('');
    cSelect.innerHTML = courses.map(c => `<option value="${c.course_id}">${c.course_name}</option>`).join('');
}

function openGradeModal(grade = null) {
    const modal = document.getElementById('grade-modal');
    modal.classList.remove('hidden');
    
    if (grade) {
        document.getElementById('modal-title').innerText = currentLang==='ar'?'تعديل درجة':'Edit Grade';
        document.getElementById('grade-id').value = grade.grade_id;
        document.getElementById('grade-score').value = grade.score;
        document.getElementById('grade-student').value = grade.student_id;
        document.getElementById('grade-course').value = grade.course_id;
        // Disable student/course selection in edit mode to prevent duplicates logic complexity
        document.getElementById('grade-student').disabled = true;
        document.getElementById('grade-course').disabled = true;
    } else {
        document.getElementById('modal-title').innerText = currentLang==='ar'?'إضافة درجة':'Add Grade';
        document.getElementById('grade-id').value = '';
        document.getElementById('grade-score').value = '';
        document.getElementById('grade-student').disabled = false;
        document.getElementById('grade-course').disabled = false;
    }
}

document.querySelector('.close-modal').onclick = () => document.getElementById('grade-modal').classList.add('hidden');

document.getElementById('grade-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const gradeId = document.getElementById('grade-id').value;
    const isEdit = !!gradeId;
    
    const payload = {
        student_id: document.getElementById('grade-student').value,
        course_id: document.getElementById('grade-course').value,
        score: document.getElementById('grade-score').value,
        semester: document.getElementById('grade-semester').value,
        academic_year: document.getElementById('grade-year').value,
        instructor_id: currentUser.id
    };

    try {
        const url = isEdit ? `/grades/${gradeId}` : '/grades';
        const method = isEdit ? 'PUT' : 'POST';
        
        await fetchAPI(url, {
            method: method,
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload)
        });
        
        document.getElementById('grade-modal').classList.add('hidden');
        renderTab('manage-grades');
    } catch (e) {
        alert('Error: ' + e.message);
    }
});

// --- Auth & Navigation ---
document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = document.getElementById('login-submit-btn');
    const err = document.getElementById('login-error');
    btn.disabled = true; err.classList.add('hidden');

    try {
        const data = await fetchAPI('/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                username: document.getElementById('username').value, 
                password: document.getElementById('password').value 
            })
        });

        if (data.success) {
            currentUser = data;
            document.getElementById('login-page').classList.remove('active');
            document.getElementById('dashboard-page').classList.add('active');
            
            document.getElementById('user-display-name').innerText = currentUser.name;
            document.getElementById('user-role-badge').innerText = currentUser.role.toUpperCase();
            document.getElementById('user-avatar').innerText = currentUser.name[0].toUpperCase();
            
            document.querySelectorAll('.role-nav').forEach(el => el.classList.add('hidden'));
            if(currentUser.role === 'instructor') document.getElementById('instructor-nav').classList.remove('hidden');
            if(currentUser.role === 'student') document.getElementById('student-nav').classList.remove('hidden');
            
            renderTab('home');
        }
    } catch (error) {
        err.innerText = error.message;
        err.classList.remove('hidden');
    } finally {
        btn.disabled = false;
    }
});

document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', (e) => {
        if(item.id === 'logout-btn') return;
        document.querySelectorAll('.nav-item').forEach(i => i.classList.remove('active'));
        item.classList.add('active');
        renderTab(item.getAttribute('data-tab'));
    });
});

document.getElementById('logout-btn').addEventListener('click', () => location.reload());
document.getElementById('lang-btn').addEventListener('click', () => {
    currentLang = currentLang === 'ar' ? 'en' : 'ar';
    updatePageLanguage();
    if(currentUser) renderTab(document.querySelector('.nav-item.active').getAttribute('data-tab'));
});

// Init
updatePageLanguage();