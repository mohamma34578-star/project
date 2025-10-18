// =================================================================
// نظام تسجيل المشاريع الطلابية - الكود الكامل بعد دمج FIREBASE
// =================================================================

// -----------------------------------------------------------------
// 1. الدوال الأساسية لإدارة التخزين (استبدال localStorage بـ Firebase)
// -----------------------------------------------------------------

const SETTINGS_COLLECTION = 'settings';
const PROJECTS_COLLECTION = 'projects';
const SETTINGS_DOC_ID = 'globalSettings'; 

/**
 * جلب قائمة المشاريع من Firestore.
 * @returns {Promise<Array>} قائمة المشاريع.
 */
async function getProjects() {
    try {
        const snapshot = await db.collection(PROJECTS_COLLECTION).orderBy('timestamp', 'asc').get();
        
        // تحويل البيانات إلى مصفوفة وإضافة الـ ID
        const projects = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        return projects;
    } catch (error) {
        console.error('خطأ في قراءة المشاريع من Firestore:', error);
        return [];
    }
}

/**
 * إضافة مشروع جديد إلى Firestore.
 */
async function addProject(projectData) {
    try {
        // إضافة حقل timestamp لضمان الترتيب الصحيح
        await db.collection(PROJECTS_COLLECTION).add({
            ...projectData,
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        return true;
    } catch (error) {
        console.error('خطأ في حفظ المشروع إلى Firestore:', error);
        alert('حدث خطأ أثناء حفظ البيانات. يرجى المحاولة مرة أخرى.');
        return false;
    }
}

/**
 * تحديث مشروع موجود في Firestore.
 */
async function updateProject(projectId, projectData) {
    try {
        await db.collection(PROJECTS_COLLECTION).doc(projectId).update(projectData);
        return true;
    } catch (error) {
        console.error('خطأ في تحديث المشروع:', error);
        alert('فشل في تحديث بيانات المشروع.');
        return false;
    }
}

/**
 * حذف مشروع من Firestore.
 */
async function deleteProject(projectId) {
    try {
        await db.collection(PROJECTS_COLLECTION).doc(projectId).delete();
        return true;
    } catch (error) {
        console.error('خطأ في حذف المشروع:', error);
        alert('فشل في حذف المشروع.');
        return false;
    }
}


/**
 * جلب جميع الإعدادات العامة من Firestore (الحالة، الحد الأقصى، التخصيص).
 */
async function getGlobalSettings() {
    try {
        const doc = await db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).get();
        if (doc.exists) {
            return doc.data();
        }
        // القيم الافتراضية في حال عدم وجود المستند
        return {
            isRegistrationOpen: true,
            maxStudentsLimit: 2,
            custom: {
                studentTitle: 'تسجيل المشروع',
                adminTitle: 'لوحة تحكم الإدارة',
                submitBtnText: '✅ تسجيل المشروع',
                primaryColor: '#3498db'
            }
        };
    } catch (error) {
        console.error('خطأ في جلب الإعدادات:', error);
        return null;
    }
}

/**
 * حفظ أو تحديث الإعدادات العامة في Firestore.
 */
async function setGlobalSettings(data) {
    try {
        // نستخدم set مع merge: true لتحديث الحقول فقط دون مسح الباقي
        await db.collection(SETTINGS_COLLECTION).doc(SETTINGS_DOC_ID).set(data, { merge: true });
        return true;
    } catch (error) {
        console.error('خطأ في حفظ الإعدادات:', error);
        alert('فشل في حفظ الإعدادات. يرجى التحقق من اتصالك.');
        return false;
    }
}


// -----------------------------------------------------------------
// 2. دوال مساعدة في العرض
// -----------------------------------------------------------------

/**
 * تحديث واجهة حالة التسجيل في صفحة الإدارة.
 */
function updateRegistrationStatusUI(isOpen) {
    const statusText = document.getElementById('registration-status-text');
    const toggleBtn = document.getElementById('toggle-registration-btn');
    const statusSection = document.getElementById('registration-status-section');

    if (statusText && toggleBtn && statusSection) {
        if (isOpen) {
            statusText.textContent = 'مفتوح - يمكن للطلاب التسجيل حالياً';
            statusText.style.color = '#27ae60';
            toggleBtn.textContent = '🛑 إيقاف التسجيل للطلاب';
            toggleBtn.className = 'button danger';
            statusSection.style.borderColor = '#27ae60';
        } else {
            statusText.textContent = 'مغلق - لا يمكن للطلاب التسجيل حالياً';
            statusText.style.color = '#e74c3c';
            toggleBtn.textContent = '▶️ تفعيل التسجيل للطلاب';
            toggleBtn.className = 'button primary';
            statusSection.style.borderColor = '#e74c3c';
        }
    }
}

/**
 * تحديث رسالة إغلاق التسجيل في صفحة الطالب.
 */
function displayRegistrationClosedMessage() {
    const form = document.getElementById('project-form');
    const container = document.querySelector('.container');
    const existingMessage = document.getElementById('closed-message');

    if (form && container && !existingMessage) {
        form.style.display = 'none';

        const closedMessageHTML = `
            <div id="closed-message" class="info-box danger-message">
                <h2>⛔ تم إيقاف التسجيل مؤقتاً</h2>
                <p style="font-size: 1.1em; margin-top: 10px;">نظام تسجيل المشاريع مغلق حالياً من قبل الإدارة. يرجى المحاولة لاحقاً.</p>
            </div>
        `;
        // إظهار الرسالة قبل جدول المشاريع
        document.querySelector('h2[id^="projects-table"]').insertAdjacentHTML('beforebegin', closedMessageHTML);
    }
}

/**
 * عرض جدول المشاريع في صفحة الطالب.
 */
function renderProjectsTable(projects) {
    const tableBody = document.getElementById('projects-table')?.querySelector('tbody');
    if (!tableBody) return;

    tableBody.innerHTML = ''; // مسح المحتوى القديم

    if (projects.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="4" style="text-align: center;">لا يوجد مشاريع مسجلة بعد.</td></tr>';
        return;
    }

    projects.forEach((project, index) => {
        // ترتيب اسماء الطلاب ونوع الدراسة في نص واحد
        const studentsList = project.students.map(s => `${s.name} (${s.studyType})`).join('، ');

        const row = tableBody.insertRow();
        row.insertCell().textContent = index + 1;
        row.insertCell().textContent = project.projectName;
        row.insertCell().textContent = studentsList;
        row.insertCell().textContent = project.registrationDate;
    });
}

/**
 * عرض جدول المشاريع في صفحة الإدارة مع أدوات التعديل والحذف.
 */
function renderAdminTable(projects) {
    const tableBody = document.getElementById('admin-table')?.querySelector('tbody');
    if (!tableBody) return;

    tableBody.innerHTML = ''; // مسح المحتوى القديم

    if (projects.length === 0) {
        tableBody.innerHTML = '<tr><td colspan="5" style="text-align: center;">لا يوجد مشاريع مسجلة بعد.</td></tr>';
        return;
    }

    projects.forEach((project, index) => {
        const studentsList = project.students.map(s => `${s.name} (${s.studyType})`).join('، ');

        const row = tableBody.insertRow();
        row.insertCell().textContent = index + 1;
        row.insertCell().textContent = project.projectName;
        row.insertCell().textContent = studentsList;
        row.insertCell().textContent = project.mainStudyType;

        const actionsCell = row.insertCell();
        
        // زر التعديل
        const editBtn = document.createElement('button');
        editBtn.textContent = '✏️ تعديل';
        editBtn.className = 'button secondary small-btn';
        // تمرير الـ ID إلى الزر
        editBtn.onclick = () => showEditForm(project.id, project); 
        actionsCell.appendChild(editBtn);

        // زر الحذف
        const deleteBtn = document.createElement('button');
        deleteBtn.textContent = '🗑️ حذف';
        deleteBtn.className = 'button danger small-btn';
        deleteBtn.onclick = () => handleDeleteProject(project.id, project.projectName);
        actionsCell.appendChild(deleteBtn);
    });
}


// -----------------------------------------------------------------
// 3. منطق صفحة الطالب (Student Logic)
// -----------------------------------------------------------------

let maxStudentsLimit = 2; // قيمة افتراضية سيتم تحديثها من Firebase

/**
 * تهيئة صفحة الطالب وجلب البيانات من Firebase.
 */
async function initStudentPage() {
    // جلب الإعدادات (الحالة والحد الأقصى)
    const settings = await getGlobalSettings();
    if (!settings) return;

    // 1. تحديث حالة التسجيل
    if (!settings.isRegistrationOpen) {
        // إذا كان مغلقاً، أخفِ الفورم وأظهر رسالة الإغلاق
        document.getElementById('project-form').style.display = 'none';
        displayRegistrationClosedMessage();
    }
    
    // 2. تحديث الحد الأقصى للطلاب
    maxStudentsLimit = settings.maxStudentsLimit;
    
    // 3. عرض قائمة المشاريع
    const projects = await getProjects();
    renderProjectsTable(projects);

    // ربط الحدث بزر إضافة طالب
    document.getElementById('add-student-btn')?.addEventListener('click', addStudentField);
    // إضافة حقلين افتراضيين للطالب (لأن الحد الأدنى اثنين)
    if (document.querySelectorAll('.student-field').length === 0) {
        addStudentField();
        addStudentField();
    }
    
    // ربط الحدث بنموذج التسجيل
    document.getElementById('project-form')?.addEventListener('submit', handleSubmitProject);
}


/**
 * دالة إضافة حقل طالب جديد (تعتمد على maxStudentsLimit القادمة من Firebase).
 */
function addStudentField() {
    const studentsContainer = document.getElementById('students-container');
    const currentStudents = studentsContainer.querySelectorAll('.student-field').length;
    const limitMessage = document.getElementById('limit-message');

    if (currentStudents >= maxStudentsLimit) {
        limitMessage.style.display = 'block';
        return;
    }
    limitMessage.style.display = 'none';

    // ... (باقي الكود الخاص بإضافة حقل الطالب)
    // الكود الأصلي لإضافة حقل الطالب لا يحتاج لتغيير سوى اعتماده على maxStudentsLimit
    const studentFieldDiv = document.createElement('div');
    studentFieldDiv.className = 'student-field';
    studentFieldDiv.innerHTML = `
        <label for="studentName-${currentStudents + 1}">الاسم الكامل:</label>
        <input type="text" id="studentName-${currentStudents + 1}" placeholder="اسم الطالب ${currentStudents + 1}" required>
        
        <label for="studyType-${currentStudents + 1}">نوع الدراسة:</label>
        <select id="studyType-${currentStudents + 1}" required>
            <option value="بكالوريوس">بكالوريوس</option>
            <option value="ماجستير">ماجستير</option>
            <option value="دكتوراة">دكتوراة</option>
        </select>
        
        <button type="button" class="button danger small-btn remove-student-btn">حذف</button>
    `;
    studentsContainer.appendChild(studentFieldDiv);

    // ربط زر الحذف
    studentFieldDiv.querySelector('.remove-student-btn').addEventListener('click', function() {
        studentsContainer.removeChild(studentFieldDiv);
        // إخفاء رسالة الحد الأقصى عند حذف طالب
        document.getElementById('limit-message').style.display = 'none';
    });
}


/**
 * دالة معالجة إرسال النموذج وحفظ المشروع في Firebase.
 */
async function handleSubmitProject(e) {
    e.preventDefault();

    const projectName = document.getElementById('projectName').value.trim();
    const studentsContainer = document.getElementById('students-container');
    const studentFields = studentsContainer.querySelectorAll('.student-field');
    const students = [];
    let mainStudyType = '';

    // جمع بيانات الطلاب
    studentFields.forEach((field, index) => {
        const nameInput = field.querySelector(`input[id^="studentName-"]`);
        const studyTypeSelect = field.querySelector(`select[id^="studyType-"]`);
        
        if (nameInput?.value.trim() && studyTypeSelect) {
            students.push({
                name: nameInput.value.trim(),
                studyType: studyTypeSelect.value
            });
            // تحديد نوع الدراسة الرئيسي (نأخذ الأول كمؤشر)
            if (index === 0) {
                mainStudyType = studyTypeSelect.value;
            }
        }
    });

    if (students.length === 0) {
        alert('يجب تسجيل طالب واحد على الأقل.');
        return;
    }
    
    // التحقق من تكرار اسم المشروع (يجب جلب القائمة من Firebase)
    const projects = await getProjects();
    const isDuplicate = projects.some(p => p.projectName.trim() === projectName);
    if (isDuplicate) {
        alert('⚠️ اسم المشروع هذا مسجل بالفعل. يرجى اختيار اسم آخر.');
        return;
    }

    const projectData = {
        projectName: projectName,
        students: students,
        mainStudyType: mainStudyType,
        registrationDate: new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }),
    };

    // ⛔ استخدام الدالة الجديدة للحفظ على Firebase
    const success = await addProject(projectData);
    
    if (success) {
        alert('✅ تم تسجيل المشروع بنجاح!');
        document.getElementById('project-form').reset();
        
        // إعادة عرض الجدول بعد الحفظ
        const updatedProjects = await getProjects();
        renderProjectsTable(updatedProjects);
    }
}


// -----------------------------------------------------------------
// 4. منطق صفحة الإدارة (Admin Logic)
// -----------------------------------------------------------------

// متغير لتخزين ID المشروع الذي يتم تعديله حالياً
let currentEditingProjectId = null; 

/**
 * تهيئة صفحة الإدارة وجلب البيانات والإعدادات من Firebase.
 */
async function initAdminPage() {
    // 1. جلب الإعدادات وعرض الحالة الحالية والـ Limit
    const settings = await getGlobalSettings();
    if (settings) {
        updateRegistrationStatusUI(settings.isRegistrationOpen);
        document.getElementById('maxStudentsLimitInput').value = settings.maxStudentsLimit;
        // تطبيق التخصيصات (الألوان والعناوين)
        applyCustomizations(settings.custom);
        
        // تعبئة نموذج التخصيص
        document.getElementById('studentTitleInput').value = settings.custom.studentTitle;
        document.getElementById('adminTitleInput').value = settings.custom.adminTitle;
        document.getElementById('submitBtnTextInput').value = settings.custom.submitBtnText;
        document.getElementById('primaryColorInput').value = settings.custom.primaryColor;
    }

    // 2. تحديث جدول المشاريع
    const projects = await getProjects();
    renderAdminTable(projects);


    // 3. ربط زر تبديل حالة التسجيل (الحل للمشكلة #2)
    document.getElementById('toggle-registration-btn')?.addEventListener('click', async () => {
        const currentSettings = await getGlobalSettings();
        if (!currentSettings) return;

        const newStatus = !currentSettings.isRegistrationOpen;

        // تحديث الحالة في Firebase للجميع
        const success = await setGlobalSettings({ isRegistrationOpen: newStatus });
        
        if (success) {
            updateRegistrationStatusUI(newStatus);
            alert(`تم ${newStatus ? 'تفعيل' : 'إيقاف'} التسجيل بنجاح للطلاب.`);
            // إعادة تحميل الجدول (اختياري)
            const projects = await getProjects();
            renderAdminTable(projects);
        }
    });

    // 4. ربط حدث التعديل والحفظ في الإدارة
    document.getElementById('customize-form')?.addEventListener('submit', handleSaveCustomizations);
    document.getElementById('admin-edit-form')?.addEventListener('submit', handleSaveEdit);
    document.getElementById('cancel-edit-btn')?.addEventListener('click', hideEditForm);

    // 5. ربط زر التصدير
    document.getElementById('export-btn')?.addEventListener('click', handleExportData);
}


/**
 * دالة عرض نموذج التعديل في صفحة الإدارة.
 */
function showEditForm(projectId, project) {
    currentEditingProjectId = projectId;
    
    // إخفاء جدول الإدارة وإظهار نموذج التعديل
    document.getElementById('admin-projects').style.display = 'none';
    const editSection = document.getElementById('edit-project-section');
    if (editSection) {
        editSection.style.display = 'block';

        // تعبئة النموذج
        document.getElementById('editProjectName').value = project.projectName;
        document.getElementById('editMainStudyType').value = project.mainStudyType;

        const studentsContainer = document.getElementById('edit-students-container');
        studentsContainer.innerHTML = ''; // مسح المحتوى القديم

        project.students.forEach((student, index) => {
            addEditStudentField(student.name, student.studyType, index);
        });

        // التأكد من تطبيق الحد الأقصى
        const limitMessage = document.getElementById('edit-limit-message');
        const studentFieldsCount = project.students.length;
        if (studentFieldsCount >= maxStudentsLimit) {
            limitMessage.style.display = 'block';
        } else {
            limitMessage.style.display = 'none';
        }
        
        // ربط زر إضافة طالب جديد في نموذج التعديل
        document.getElementById('add-edit-student-btn').onclick = () => {
            const currentCount = studentsContainer.querySelectorAll('.student-field').length;
            if (currentCount < maxStudentsLimit) {
                addEditStudentField('', 'بكالوريوس', currentCount);
                // تحديث رسالة الحد الأقصى بعد الإضافة
                if (currentCount + 1 >= maxStudentsLimit) {
                    document.getElementById('edit-limit-message').style.display = 'block';
                }
            }
        };
    }
}

/**
 * دالة مساعدة لإضافة حقل طالب في نموذج التعديل.
 */
function addEditStudentField(name = '', studyType = 'بكالوريوس', index = 0) {
    const studentsContainer = document.getElementById('edit-students-container');
    const studentFieldDiv = document.createElement('div');
    studentFieldDiv.className = 'student-field';
    studentFieldDiv.innerHTML = `
        <label for="editStudentName-${index}">الاسم الكامل:</label>
        <input type="text" id="editStudentName-${index}" value="${name}" placeholder="اسم الطالب" required>
        
        <label for="editStudyType-${index}">نوع الدراسة:</label>
        <select id="editStudyType-${index}" required>
            <option value="بكالوريوس" ${studyType === 'بكالوريوس' ? 'selected' : ''}>بكالوريوس</option>
            <option value="ماجستير" ${studyType === 'ماجستير' ? 'selected' : ''}>ماجستير</option>
            <option value="دكتوراة" ${studyType === 'دكتوراة' ? 'selected' : ''}>دكتوراة</option>
        </select>
        
        <button type="button" class="button danger small-btn remove-student-btn">حذف</button>
    `;
    studentsContainer.appendChild(studentFieldDiv);

    // ربط زر الحذف
    studentFieldDiv.querySelector('.remove-student-btn').addEventListener('click', function() {
        studentsContainer.removeChild(studentFieldDiv);
        // إخفاء رسالة الحد الأقصى عند حذف طالب
        document.getElementById('edit-limit-message').style.display = 'none';
    });
}


/**
 * دالة إخفاء نموذج التعديل.
 */
function hideEditForm() {
    document.getElementById('edit-project-section').style.display = 'none';
    document.getElementById('admin-projects').style.display = 'block';
    currentEditingProjectId = null;
}

/**
 * معالجة حفظ تعديلات المشروع (تحديث في Firebase).
 */
async function handleSaveEdit(e) {
    e.preventDefault();

    if (!currentEditingProjectId) return;

    const newProjectName = document.getElementById('editProjectName').value.trim();
    const newMainStudyType = document.getElementById('editMainStudyType').value;
    const studentsContainer = document.getElementById('edit-students-container');
    const studentFields = studentsContainer.querySelectorAll('.student-field');
    const newStudents = [];

    // جمع بيانات الطلاب المعدلة
    studentFields.forEach(field => {
        const nameInput = field.querySelector('input[type="text"]');
        const studyTypeSelect = field.querySelector('select');
        
        if (nameInput?.value.trim() && studyTypeSelect) {
            newStudents.push({
                name: nameInput.value.trim(),
                studyType: studyTypeSelect.value
            });
        }
    });

    if (newStudents.length === 0) {
        alert('يجب تسجيل طالب واحد على الأقل.');
        return;
    }

    const updatedProjectData = {
        projectName: newProjectName,
        students: newStudents,
        mainStudyType: newMainStudyType,
        // لا نغير تاريخ التسجيل الأصلي
    };

    // ⛔ استخدام دالة التحديث في Firebase
    const success = await updateProject(currentEditingProjectId, updatedProjectData);
    
    if (success) {
        alert('✅ تم تحديث المشروع بنجاح!');
        hideEditForm();
        
        // إعادة عرض الجدول بعد التحديث
        const updatedProjects = await getProjects();
        renderAdminTable(updatedProjects);
    }
}


/**
 * معالجة حذف مشروع (حذف من Firebase).
 */
async function handleDeleteProject(projectId, projectName) {
    if (confirm(`هل أنت متأكد من حذف المشروع: "${projectName}"؟`)) {
        // ⛔ استخدام دالة الحذف في Firebase
        const success = await deleteProject(projectId);
        
        if (success) {
            alert('🗑️ تم حذف المشروع بنجاح!');
            // إعادة عرض الجدول بعد الحذف
            const updatedProjects = await getProjects();
            renderAdminTable(updatedProjects);
        }
    }
}


/**
 * معالجة حفظ التخصيصات والحد الأقصى (تحديث في Firebase).
 */
async function handleSaveCustomizations(e) {
    e.preventDefault();

    // ... جمع البيانات من النموذج
    const newMaxLimit = parseInt(document.getElementById('maxStudentsLimitInput').value);
    
    if (isNaN(newMaxLimit) || newMaxLimit < 1) {
        alert('يرجى إدخال حد أقصى صحيح لعدد الطلاب (أكبر من صفر).');
        return;
    }

    const newCustomizations = {
        studentTitle: document.getElementById('studentTitleInput').value.trim(),
        adminTitle: document.getElementById('adminTitleInput').value.trim(),
        submitBtnText: document.getElementById('submitBtnTextInput').value.trim(),
        primaryColor: document.getElementById('primaryColorInput').value,
    };

    const dataToUpdate = {
        maxStudentsLimit: newMaxLimit,
        custom: newCustomizations
    };

    // ⛔ استخدام دالة التحديث في Firebase
    const success = await setGlobalSettings(dataToUpdate);
    
    if (success) {
        // تطبيق التخصيصات فوراً على الصفحة الحالية
        applyCustomizations(newCustomizations); 
        alert('🎨 تم حفظ التخصيصات والإعدادات بنجاح!');
        // لا نحتاج لإعادة تحميل الجدول، فقط تحديث الواجهة
    }
}


/**
 * تصدير البيانات إلى CSV (هذه الدالة تبقى كما هي في معظمها).
 */
async function handleExportData() {
    // جلب أحدث البيانات من Firebase
    const projects = await getProjects();
    
    if (projects.length === 0) {
        alert('لا توجد مشاريع لتصديرها.');
        return;
    }

    let csvContent = "تسلسل,اسم المشروع,الطلاب المشاركون,نوع الدراسة الرئيسي,تاريخ التسجيل\n";

    projects.forEach((project, index) => {
        // ... (منطق تحويل الطلاب إلى نص واحد)
        const studentsText = project.students.map(s => `${s.name} (${s.studyType})`).join(' و ');

        const row = [
            index + 1,
            // التأكد من خلو النص من الفواصل لتجنب مشاكل CSV
            `"${project.projectName.replace(/"/g, '""')}"`, 
            `"${studentsText.replace(/"/g, '""')}"`,
            project.mainStudyType,
            project.registrationDate
        ].join(',');
        csvContent += row + "\n";
    });

    // ... (منطق إنشاء وتحميل الملف)
    const blob = new Blob(["\ufeff" + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Projects_Export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    alert('📊 تم تصدير البيانات بنجاح!');
}


// -----------------------------------------------------------------
// 5. تطبيق التخصيصات والألوان
// -----------------------------------------------------------------

/**
 * تطبيق الألوان والعناوين المخصصة (تبقى كما هي، لكن تستدعي getGlobalSettings).
 */
async function applyCustomizations(initialCustom = null) {
    let custom;
    if (initialCustom) {
        custom = initialCustom;
    } else {
        const settings = await getGlobalSettings();
        if (!settings) return;
        custom = settings.custom;
    }

    // ... (منطق تحديث العناوين والألوان كما هو في الكود الأصلي)
    
    // تحديث عناوين الصفحات (في student.html و admin.html)
    const studentTitleEl = document.getElementById('page-title-student');
    if (studentTitleEl) {
        studentTitleEl.textContent = custom.studentTitle;
        document.title = custom.studentTitle;
    }

    const adminTitleEl = document.getElementById('page-title-admin');
    if (adminTitleEl) {
        adminTitleEl.textContent = custom.adminTitle;
        document.title = custom.adminTitle;
    }

    // تحديث نص زر التسجيل (في student.html)
    const submitBtn = document.getElementById('submit-project-btn');
    if (submitBtn) {
        submitBtn.textContent = custom.submitBtnText;
    }

    // تحديث الألوان الرئيسية (في style.css)
    const styleSheet = document.getElementById('custom-style');
    const primaryColor = custom.primaryColor || '#3498db'; 

    styleSheet.innerHTML = `
        :root {
            --primary-color: ${primaryColor};
        }
        h1 {
            border-bottom-color: ${primaryColor} !important;
        }
        .button.primary,
        button[type="submit"] {
            background-color: ${primaryColor};
            border-color: ${primaryColor};
        }
        .button.primary:hover,
        button[type="submit"]:hover {
            background-color: ${primaryColor}E0; /* 90% opacity */
        }
        .role-links a:nth-child(1) {
             background-color: ${primaryColor};
        }
        /* تحديث لون الحدود في صفحة الإدارة أيضاً */
        #registration-status-section {
            border-color: ${primaryColor} !important;
        }
    `;
}

// -----------------------------------------------------------------
// 6. تنفيذ الدوال بناءً على الصفحة
// -----------------------------------------------------------------

applyCustomizations(); 

if (document.getElementById('project-form') || document.getElementById('projects-table')) {
    initStudentPage();
} else if (document.getElementById('registration-status-section') || document.getElementById('customize-settings')) {
    initAdminPage();
} else if (document.getElementById('admin-login-form')) {
    // منطق تسجيل الدخول لا يتغير، حيث أنه يعتمد على كلمة مرور ثابتة
    document.getElementById('admin-login-form').addEventListener('submit', function(e) {
        e.preventDefault();
        const password = document.getElementById('admin-password').value;
        const errorMessage = document.getElementById('error-message');
        
        // هنا يمكنك إما:
        // 1. استخدام كلمة مرور ثابتة مخزنة في Firebase (متقدم وغير آمن تماماً)
        // 2. استخدام كلمة مرور ثابتة في الكود (الخيار الحالي والأكثر شيوعاً للمشاريع البسيطة على GitHub Pages)
        const ADMIN_PASSWORD = 'adminin2025#pass'; // غيّر هذه القيمة

        if (password === ADMIN_PASSWORD) {
            window.location.href = 'admin.html';
        } else {
            errorMessage.style.display = 'block';
        }
    });
}