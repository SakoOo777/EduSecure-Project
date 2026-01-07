CREATE DATABASE EducationalPlatform;
GO
USE EducationalPlatform;
GO
-- إنشاء جدول المستخدمين (للمصادقة والصلاحيات)
CREATE TABLE Users (
    user_id INT IDENTITY(1,1) PRIMARY KEY,
    username NVARCHAR(50) NOT NULL UNIQUE,
    password_hash NVARCHAR(255) NOT NULL, -- سيتم تخزين التجزئة هنا وليس كلمة المرور النصية
    salt NVARCHAR(100) NOT NULL, -- قيمة ملح عشوائية لكل مستخدم
    role NVARCHAR(20) NOT NULL CHECK (role IN ('instructor', 'student')),
    created_at DATETIME DEFAULT GETDATE(),
    last_login DATETIME NULL,
    is_active BIT DEFAULT 1
);
GO

-- إنشاء جدول الطلاب (للمعلومات الحساسة - PII)
CREATE TABLE Students (
    student_id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    full_name NVARCHAR(100) NOT NULL,
    ssn NVARCHAR(20) NOT NULL, -- رقم الهوية/السجل المدني (معلومات حساسة)
    email NVARCHAR(100) NOT NULL,
    phone NVARCHAR(20) NULL,
    address NVARCHAR(255) NULL,
    date_of_birth DATE NULL,
    national_id_expiry DATE NULL,
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
);
GO

-- إنشاء جدول المدرسين
CREATE TABLE Instructors (
    instructor_id INT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    full_name NVARCHAR(100) NOT NULL,
    department NVARCHAR(50) NOT NULL,
    qualification NVARCHAR(100) NULL,
    hire_date DATE NOT NULL,
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
);
GO

-- إنشاء جدول المواد الدراسية
CREATE TABLE Courses (
    course_id INT IDENTITY(1,1) PRIMARY KEY,
    course_code NVARCHAR(20) NOT NULL UNIQUE,
    course_name NVARCHAR(100) NOT NULL,
    description NVARCHAR(MAX) NULL,
    credit_hours INT NOT NULL CHECK (credit_hours > 0)
);
GO

-- إنشاء جدول الدرجات (المعلومات الحساسة)
-- تم تعديل Foreign Keys لتجنب مشكلة "multiple cascade paths"
CREATE TABLE Grades (
    grade_id INT IDENTITY(1,1) PRIMARY KEY,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    instructor_id INT NOT NULL,
    score DECIMAL(5,2) NOT NULL CHECK (score >= 0 AND score <= 100),
    grade_letter NVARCHAR(5) NULL,
    semester NVARCHAR(20) NOT NULL,
    academic_year NVARCHAR(15) NOT NULL,
    issued_date DATETIME DEFAULT GETDATE(),
    -- لتأمين البيانات حتى عند مستوى قاعدة البيانات
    security_context NVARCHAR(255) NULL, 
    FOREIGN KEY (student_id) REFERENCES Students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES Courses(course_id) ON DELETE CASCADE,
    FOREIGN KEY (instructor_id) REFERENCES Instructors(instructor_id) ON DELETE NO ACTION -- تم التغيير من CASCADE إلى NO ACTION
);
GO

-- إنشاء جدول الشهادات الإلكترونية (مع حقول للتوقيع الرقمي)
-- تم تعديل Foreign Keys لتجنب مشكلة "multiple cascade paths"
CREATE TABLE Certificates (
    cert_id INT IDENTITY(1,1) PRIMARY KEY,
    student_id INT NOT NULL,
    course_id INT NOT NULL,
    instructor_id INT NOT NULL,
    certificate_content NVARCHAR(MAX) NOT NULL,
    certificate_hash NVARCHAR(255) NOT NULL, -- تجزئة لمحتوى الشهادة
    digital_signature VARBINARY(MAX) NOT NULL, -- التوقيع الرقمي
    public_key NVARCHAR(MAX) NULL, -- المفتاح العام للمدرس (للتحقق)
    issued_date DATETIME DEFAULT GETDATE(),
    expiry_date DATETIME NULL,
    is_revoked BIT DEFAULT 0,
    revocation_reason NVARCHAR(MAX) NULL,
    FOREIGN KEY (student_id) REFERENCES Students(student_id) ON DELETE CASCADE,
    FOREIGN KEY (course_id) REFERENCES Courses(course_id) ON DELETE CASCADE,
    FOREIGN KEY (instructor_id) REFERENCES Instructors(instructor_id) ON DELETE NO ACTION -- تم التغيير من CASCADE إلى NO ACTION
);
GO

-- إنشاء جدول لسجل التدقيق (Audit Log) لأمن النظام
CREATE TABLE AuditLog (
    log_id BIGINT IDENTITY(1,1) PRIMARY KEY,
    user_id INT NULL,
    action_type NVARCHAR(50) NOT NULL, -- مثل: 'LOGIN', 'VIEW_GRADES', 'ISSUE_CERTIFICATE'
    target_resource NVARCHAR(100) NULL, -- الشيء الذي تم الوصول إليه
    target_id INT NULL, -- معرف الشيء المستهدف
    action_timestamp DATETIME DEFAULT GETDATE(),
    ip_address NVARCHAR(45) NULL,
    user_agent NVARCHAR(255) NULL,
    status NVARCHAR(20) NOT NULL DEFAULT 'SUCCESS', -- 'SUCCESS', 'FAILED', 'BLOCKED'
    details NVARCHAR(MAX) NULL
);
GO

-- إنشاء مؤشرات (Indexes) لأداء أفضل
CREATE INDEX idx_users_username ON Users(username);
CREATE INDEX idx_grades_student ON Grades(student_id);
CREATE INDEX idx_certificates_student ON Certificates(student_id);
CREATE INDEX idx_auditlog_timestamp ON AuditLog(action_timestamp);
GO

-- إنشاء إجراء مخزن لإضافة مستخدم جديد بأمان
CREATE PROCEDURE sp_RegisterUser
    @username NVARCHAR(50),
    @password NVARCHAR(100),
    @role NVARCHAR(20),
    @full_name NVARCHAR(100),
    @ssn NVARCHAR(20) = NULL,
    @email NVARCHAR(100),
    @phone NVARCHAR(20) = NULL,
    @address NVARCHAR(255) = NULL,
    @date_of_birth DATE = NULL,
    @national_id_expiry DATE = NULL,
    @department NVARCHAR(50) = NULL,
    @qualification NVARCHAR(100) = NULL,
    @hire_date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRANSACTION;
    
    BEGIN TRY
        -- إنشاء ملح عشوائي
        DECLARE @salt NVARCHAR(100) = CONVERT(NVARCHAR(100), NEWID());
        -- تجزئة كلمة المرور مع الملح
        DECLARE @password_hash NVARCHAR(255) = CONVERT(NVARCHAR(255), HASHBYTES('SHA2_512', @password + @salt), 2);
        
        -- إدخال بيانات المستخدم
        INSERT INTO Users (username, password_hash, salt, role)
        VALUES (@username, @password_hash, @salt, @role);
        
        DECLARE @user_id INT = SCOPE_IDENTITY();
        
        -- إذا كان طالبًا
        IF @role = 'student'
        BEGIN
            INSERT INTO Students (user_id, full_name, ssn, email, phone, address, date_of_birth, national_id_expiry)
            VALUES (@user_id, @full_name, @ssn, @email, @phone, @address, @date_of_birth, @national_id_expiry);
        END
        -- إذا كان مدرسًا
        ELSE IF @role = 'instructor'
        BEGIN
            INSERT INTO Instructors (user_id, full_name, department, qualification, hire_date)
            VALUES (@user_id, @full_name, @department, @qualification, ISNULL(@hire_date, GETDATE()));
        END
        
        COMMIT TRANSACTION;
        SELECT @user_id AS new_user_id;
    END TRY
    BEGIN CATCH
        ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END
GO

-- إضافة بيانات تجريبية أساسية
INSERT INTO Courses (course_code, course_name, description, credit_hours)
VALUES 
('CS101', 'Introduction to Computer Science', 'Basic concepts of computer science', 3),
('CS201', 'Data Structures', 'Study of data structures and algorithms', 3),
('CS301', 'Cybersecurity Fundamentals', 'Introduction to information security principles', 3);
GO

-- إضافة مستخدم تجريبي - مدرس
EXEC sp_RegisterUser 
    @username = 'instructor1',
    @password = 'SecurePass123!',
    @role = 'instructor',
    @full_name = 'Dr. Ahmed Hassan',
    @email = 'ahmed.hassan@edu.com',
    @department = 'Computer Science',
    @qualification = 'PhD in Computer Security',
    @hire_date = '2018-09-01';
GO

-- إضافة مستخدم تجريبي - طالب
EXEC sp_RegisterUser 
    @username = 'student1',
    @password = 'StudentPass123!',
    @role = 'student',
    @full_name = 'Sara Abdullah',
    @ssn = '1098765432',
    @email = 'sara.student@edu.com',
    @phone = '+966500000000',
    @address = 'Riyadh, Saudi Arabia';
GO

-- إضافة درجة تجريبية
DECLARE @student_id INT, @instructor_id INT, @course_id INT;

SELECT @student_id = student_id FROM Students WHERE full_name = 'Sara Abdullah';
SELECT @instructor_id = instructor_id FROM Instructors WHERE full_name = 'Dr. Ahmed Hassan';
SELECT @course_id = course_id FROM Courses WHERE course_code = 'CS301';

INSERT INTO Grades (student_id, course_id, instructor_id, score, grade_letter, semester, academic_year)
VALUES (@student_id, @course_id, @instructor_id, 95.00, 'A+', 'Fall', '2023-2024');
GO

-- رسالة نجاح التنفيذ
PRINT 'Database schema created successfully!';
PRINT 'Use sp_RegisterUser stored procedure to register new users.';
GO