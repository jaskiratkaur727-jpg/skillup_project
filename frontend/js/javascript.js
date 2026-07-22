const dashboard = {
    storageKey: 'skillHubStudentDashboard',
    tokenKey: 'skillHubAdminToken',
    studentName: 'Guest Student',
    enrolledCourses: [],
    students: [],

    get isAdmin() { return Boolean(localStorage.getItem(this.tokenKey)); },
    get token() { return localStorage.getItem(this.tokenKey); },

    async init() {
        this.load();
        document.getElementById('studentName').textContent = this.studentName;
        document.getElementById('date').textContent = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
        this.updateEnrolledCount();
        this.updateCourseButtons();
        this.updateAuthUi();
        await this.fetchStudents();
    },

    async request(url, options = {}) {
        const headers = { ...(options.headers || {}) };
        if (this.token) headers.Authorization = `Bearer ${this.token}`;
        const response = await fetch(url, { ...options, headers });
        const body = response.status === 204 ? null : await response.json().catch(() => ({}));
        if (response.status === 401 && this.isAdmin) this.signOut();
        if (!response.ok) throw new Error(body.message || 'Something went wrong.');
        return body;
    },

    async fetchStudents() {
        try {
            this.students = await this.request('/api/students');
            this.renderStudents();
        } catch (error) {
            this.students = [];
            this.renderStudents();
            showMessage('Could not load students. Start the SkillHub server and refresh.');
        }
    },

    async addStudent(student) {
        const savedStudent = await this.request('/api/students', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(student) });
        this.students.push(savedStudent);
        this.renderStudents();
    },

    async deleteStudent(studentId) {
        await this.request(`/api/students/${encodeURIComponent(studentId)}`, { method: 'DELETE' });
        this.students = this.students.filter(student => student.id !== studentId);
        this.renderStudents();
    },

    signIn(token) { localStorage.setItem(this.tokenKey, token); this.updateAuthUi(); },
    signOut() { localStorage.removeItem(this.tokenKey); this.updateAuthUi(); this.renderStudents(); },
    updateAuthUi() {
        const isAdmin = this.isAdmin;
        document.getElementById('authStatus').textContent = isAdmin ? 'Signed in as administrator. You can manage student records.' : 'Sign in to add or delete student records.';
        document.getElementById('loginForm').classList.toggle('d-none', isAdmin);
        document.getElementById('logoutButton').classList.toggle('d-none', !isAdmin);
        document.getElementById('registerButton').disabled = !isAdmin;
        document.getElementById('registrationHelp').textContent = isAdmin ? 'You are signed in and can register a student.' : 'Administrator sign-in is required to register a student.';
    },

    addCourse(courseName) {
        if (!courseName || this.enrolledCourses.includes(courseName)) return false;
        this.enrolledCourses.push(courseName); this.save(); this.updateEnrolledCount(); this.updateCourseButtons(); return true;
    },
    setStudentName(name) { this.studentName = name || 'Guest Student'; document.getElementById('studentName').textContent = this.studentName; this.save(); },
    updateEnrolledCount() { document.getElementById('enrolledCourses').textContent = this.enrolledCourses.length; },
    updateCourseButtons() { document.querySelectorAll('.course-btn').forEach(button => { const enrolled = this.enrolledCourses.includes(button.dataset.course); button.textContent = enrolled ? 'Enrolled' : 'Enroll'; button.disabled = enrolled; }); },
    load() {
        try {
            const saved = JSON.parse(localStorage.getItem(this.storageKey)); if (!saved || typeof saved !== 'object') return;
            this.studentName = typeof saved.studentName === 'string' ? saved.studentName : this.studentName;
            this.enrolledCourses = Array.isArray(saved.enrolledCourses) ? [...new Set(saved.enrolledCourses.filter(course => typeof course === 'string'))] : [];
            if (saved.darkMode) document.body.classList.add('dark-mode');
        } catch { localStorage.removeItem(this.storageKey); }
    },
    save() { localStorage.setItem(this.storageKey, JSON.stringify({ studentName: this.studentName, enrolledCourses: this.enrolledCourses, darkMode: document.body.classList.contains('dark-mode') })); },
    renderStudents() {
        const list = document.getElementById('studentList'); const none = document.getElementById('noStudents');
        document.getElementById('totalStudents').textContent = this.students.length; list.replaceChildren();
        this.students.forEach(student => {
            const row = document.createElement('tr');
            [student.name, student.email, student.age, student.course].forEach(value => { const cell = document.createElement('td'); cell.textContent = value; row.appendChild(cell); });
            const action = document.createElement('td');
            if (this.isAdmin) { const button = document.createElement('button'); button.type = 'button'; button.className = 'btn btn-outline-danger btn-sm'; button.dataset.studentId = student.id; button.textContent = 'Delete'; action.appendChild(button); }
            else action.textContent = 'Admin only';
            row.appendChild(action); list.appendChild(row);
        });
        none.classList.toggle('d-none', this.students.length > 0);
    }
};

function showMessage(message) { const popup = document.createElement('div'); popup.className = 'popup'; popup.textContent = message; document.body.appendChild(popup); setTimeout(() => popup.remove(), 2500); }
function scrollToSection(id) { document.getElementById(id).scrollIntoView({ behavior: 'smooth' }); }
const courseDetails = { 'HTML & CSS': 'Learn to build responsive, well-designed websites from scratch.', JavaScript: 'Add dynamic behavior and interactivity to your websites.', React: 'Build reusable user interfaces with modern React.', 'Mongo DB': 'Store, organize, and query application data.', Bootstrap: 'Create responsive layouts quickly with Bootstrap components.', 'React JS': 'Deepen your React skills through practical UI projects.', 'MERN Stack': 'Learn MongoDB, Express, React, and Node together.', Java: 'Build strong programming foundations with Java.', Python: 'Start programming with versatile, beginner-friendly Python.' };

document.addEventListener('DOMContentLoaded', async () => {
    await dashboard.init();
    const modal = new bootstrap.Modal(document.getElementById('courseModal')); const modalCourse = document.getElementById('modalCourse'); const description = document.getElementById('courseDescription');
    const openEnrollment = (course = '') => { modalCourse.value = course; description.textContent = course ? courseDetails[course] : 'Select a course to see its details and complete the mock checkout.'; modal.show(); };
    ['themeBtn', 'theme'].forEach(id => document.getElementById(id).addEventListener('click', () => { document.body.classList.toggle('dark-mode'); dashboard.save(); }));
    document.getElementById('getstarted').addEventListener('click', () => scrollToSection('courses'));
    document.getElementById('learnMore').addEventListener('click', () => scrollToSection('about'));
    document.getElementById('joinToday').addEventListener('click', () => scrollToSection('registration'));
    document.querySelectorAll('.course-btn').forEach(button => button.addEventListener('click', () => openEnrollment(button.dataset.course)));
    document.getElementById('addCourse').addEventListener('click', () => openEnrollment());
    document.getElementById('loginForm').addEventListener('submit', async event => {
        event.preventDefault();
        try { const result = await dashboard.request('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: document.getElementById('adminEmail').value, password: document.getElementById('adminPassword').value }) }); dashboard.signIn(result.token); event.currentTarget.reset(); showMessage('Administrator access enabled.'); }
        catch (error) { showMessage(error.message); }
    });
    document.getElementById('logoutButton').addEventListener('click', () => { dashboard.signOut(); showMessage('Signed out.'); });
    document.getElementById('studentList').addEventListener('click', async event => { const button = event.target.closest('[data-student-id]'); if (!button || !confirm('Delete this student record?')) return; try { await dashboard.deleteStudent(button.dataset.studentId); showMessage('Student record deleted.'); } catch (error) { showMessage(error.message); } });
    modalCourse.addEventListener('change', () => { description.textContent = courseDetails[modalCourse.value] || 'Select a course to see its details and complete the mock checkout.'; });
    document.getElementById('confirmEnrollment').addEventListener('click', () => { const course = modalCourse.value, method = document.getElementById('paymentMethod').value, id = document.getElementById('demoPayment').value.trim(), pin = document.getElementById('demoPin').value.trim(); if (!course || !method || !id || pin.length !== 4) return showMessage('Choose a course and complete the demo payment fields.'); if (!dashboard.addCourse(course)) return showMessage('You are already enrolled in this course.'); modal.hide(); document.getElementById('paymentMethod').selectedIndex = 0; document.getElementById('demoPayment').value = ''; document.getElementById('demoPin').value = ''; showMessage(`Demo payment approved. You are enrolled in ${course}.`); });
    document.getElementById('registrationForm').addEventListener('submit', async event => { event.preventDefault(); const name = document.getElementById('name').value.trim(), email = document.getElementById('email').value.trim(), age = Number(document.getElementById('age').value), course = document.getElementById('course').value; if (!dashboard.isAdmin) return showMessage('Please sign in as an administrator first.'); if (!name || !email || !age || course === 'Select Course') return showMessage('Please complete every registration field.'); try { await dashboard.addStudent({ name, email, age, course }); dashboard.setStudentName(name); dashboard.addCourse(course); event.currentTarget.reset(); document.getElementById('course').selectedIndex = 0; showMessage(`Student ${name} registered.`); } catch (error) { showMessage(error.message); } });
});
