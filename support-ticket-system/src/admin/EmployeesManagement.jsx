import { useEffect, useMemo, useState } from 'react';

import {
  FaUsers,
  FaSearch,
  FaSyncAlt,
  FaUser,
  FaPhone,
  FaCalendarAlt,
  FaEye,
  FaTimes,
  FaUserTie,
  FaPlus,
  FaEnvelope,
  FaEdit,
  FaTrash,
  FaSave,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';
import styles from './EmployeesManagement.module.css';
import { logActivity } from '../lib/activityLogger';
import { manageAdminAccount } from '../lib/adminAccountApi';

const EMAIL_DOMAIN = '@demo.com';

const initialForm = {
  full_name: '',
  username: '',
  email: '',
  phone: '',
};

function EmployeesManagement() {
  const [employees, setEmployees] = useState([]);
  const [search, setSearch] = useState('');
  const [selectedEmployee, setSelectedEmployee] = useState(null);
  const [editingEmployee, setEditingEmployee] = useState(false);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [editEmployeeForm, setEditEmployeeForm] = useState(null);
  const [editEmployeeError, setEditEmployeeError] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const [formData, setFormData] = useState(initialForm);

  // جلب الموظفين
  const loadEmployees = async () => {
    try {
      setLoading(true);
      setError('');

      const { data, error } = await supabase
        .from('profiles')
        .select(
          'id, username, full_name, email, phone, role, created_at, is_active'
        )
        .eq('role', 'employee')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      setEmployees(data || []);
    } catch (err) {
      console.error('Employees loading error:', err);
      setError(err.message || 'حدث خطأ أثناء تحميل الموظفين.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmployees();
  }, []);

  // البحث
  const filteredEmployees = useMemo(() => {
    const value = search.trim().toLowerCase();

    if (!value) return employees;

    return employees.filter((employee) =>
      [
        employee.full_name,
        employee.username,
        employee.email,
        employee.phone,
      ].some((field) =>
        String(field || '').toLowerCase().includes(value)
      )
    );
  }, [employees, search]);

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير محدد';

    return new Date(date).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // تحديث بيانات النموذج
  const handleInputChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // فتح نافذة الإضافة
  const openAddModal = () => {
    setError('');
    setSuccessMessage('');
    setFormData(initialForm);
    setShowAddModal(true);
  };

  // إغلاق نافذة الإضافة
  const closeAddModal = () => {
    if (saving) return;

    setShowAddModal(false);
    setFormData(initialForm);
    setError('');
  };

  // إضافة موظف جديد
  const handleAddEmployee = async (e) => {
    e.preventDefault();

    setError('');
    setSuccessMessage('');

    const fullName = formData.full_name.trim();
    const username = formData.username.trim();
    const emailPrefix = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();

    if (!fullName || !username || !emailPrefix || !phone) {
      setError('يرجى تعبئة جميع الحقول.');
      return;
    }

    // التحقق من بداية البريد
    if (!/^[a-z0-9._-]+$/.test(emailPrefix)) {
      setError(
        'بداية البريد يجب أن تحتوي على أحرف إنجليزية أو أرقام أو . _ - فقط.'
      );
      return;
    }

    // إنشاء البريد تلقائيًا
    const email = `${emailPrefix}${EMAIL_DOMAIN}`;

    // التحقق من رقم الجوال
    if (!/^05\d{8}$/.test(phone)) {
      setError(
        'رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام.'
      );
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase.functions.invoke(
        'create-account',
        {
          body: {
            full_name: fullName,
            username,
            email,
            phone,
            role: 'employee',
          },
        }
      );

      if (error) {
        throw new Error(
          data?.error || error.message || 'تعذر الاتصال بخدمة إنشاء الحساب.'
        );
      }

      if (!data?.success) {
        throw new Error(
          data?.error || 'تعذر إنشاء حساب الموظف.'
        );
      }
     await logActivity({
  action: 'create',
  entityType: 'employee',
  description: `تمت إضافة الموظف ${fullName} إلى النظام`,
});
      setSuccessMessage('تمت إضافة الموظف بنجاح.');

      setFormData(initialForm);
      setShowAddModal(false);

      await loadEmployees();

    } catch (err) {
      console.error('Add employee error:', err);

      setError(
        err.message || 'حدث خطأ أثناء إضافة الموظف.'
      );
    } finally {
      setSaving(false);
    }
  };

  const openEmployeeDetails = (employee) => {
    setSelectedEmployee(employee);
    setEditingEmployee(false);
    setEditEmployeeError('');
    setEditEmployeeForm({
      full_name: employee.full_name || '',
      username: employee.username || '',
      email: employee.email || '',
      phone: employee.phone || '',
    });
  };

  const saveEmployeeChanges = async (event) => {
    event.preventDefault();
    if (!selectedEmployee || !editEmployeeForm) return;
    setAccountActionLoading(true);
    setEditEmployeeError('');
    try {
      await manageAdminAccount('update', selectedEmployee.id, editEmployeeForm);
      setSelectedEmployee({ ...selectedEmployee, ...editEmployeeForm });
      setEditingEmployee(false);
      setSuccessMessage('تم تحديث بيانات الموظف.');
      await loadEmployees();
    } catch (error) {
      setEditEmployeeError(error.message || 'تعذر تحديث بيانات الموظف.');
    } finally {
      setAccountActionLoading(false);
    }
  };

  const deleteEmployee = async () => {
    if (!selectedEmployee) return;
    if (!window.confirm(`سيتم تعطيل دخول الموظف ${selectedEmployee.full_name || ''} وإخفاء حسابه مع الاحتفاظ بسجلات التذاكر. متابعة؟`)) return;
    setAccountActionLoading(true);
    setEditEmployeeError('');
    try {
      await manageAdminAccount('delete', selectedEmployee.id);
      setSelectedEmployee(null);
      setSuccessMessage('تم تعطيل حساب الموظف وإخفاؤه.');
      await loadEmployees();
    } catch (error) {
      setEditEmployeeError(error.message || 'تعذر حذف حساب الموظف.');
    } finally {
      setAccountActionLoading(false);
    }
  };

  return (
    <main className={styles.page} dir="rtl">

      {/* عنوان الصفحة */}
      <div className={styles.pageHeader}>
        <div>
          <h1>إدارة الموظفين</h1>
          <p>
            عرض ومتابعة بيانات موظفي نظام الدعم الفني.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.addButton}
            onClick={openAddModal}
          >
            <FaPlus />
            إضافة موظف
          </button>

          <button
            type="button"
            className={styles.refreshButton}
            onClick={loadEmployees}
            disabled={loading}
          >
            <FaSyncAlt />
            تحديث البيانات
          </button>
        </div>
      </div>

      {/* رسالة النجاح */}
      {successMessage && (
        <div className={styles.successMessage}>
          {successMessage}
        </div>
      )}

      {/* الإحصائيات */}
      <section className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statIcon}>
            <FaUsers />
          </div>

          <div>
            <p>إجمالي الموظفين</p>
            <h3>{loading ? '...' : employees.length}</h3>
          </div>
        </div>
      </section>

      {/* قائمة الموظفين */}
      <section className={styles.card}>

        <div className={styles.cardHeader}>
          <div>
            <h2>قائمة الموظفين</h2>
            <p>
              جميع حسابات الموظفين المسجلة في النظام.
            </p>
          </div>

          <span className={styles.count}>
            {filteredEmployees.length} موظف
          </span>
        </div>

        {/* البحث */}
        <div className={styles.searchBox}>
          <FaSearch />

          <input
            type="text"
            placeholder="ابحث بالاسم أو اسم المستخدم أو البريد أو الجوال..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {/* الخطأ */}
        {error && !showAddModal && (
          <div className={styles.errorMessage}>
            {error}
          </div>
        )}

        {/* تحميل البيانات */}
        {loading ? (
          <div className={styles.emptyState}>
            جارٍ تحميل بيانات الموظفين...
          </div>
        ) : error && employees.length === 0 ? (
          <div className={styles.emptyState}>
            تعذر تحميل بيانات الموظفين.
          </div>
        ) : filteredEmployees.length > 0 ? (

          <div className={styles.tableWrapper}>
            <table className={styles.table}>

              <thead>
                <tr>
                  <th>الموظف</th>
                  <th>اسم المستخدم</th>
                  <th>البريد الإلكتروني</th>
                  <th>رقم الجوال</th>
                  <th>تاريخ الانضمام</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {filteredEmployees.map((employee) => (
                  <tr key={employee.id}>

                    <td>
                      <div className={styles.employeeCell}>
                        <div className={styles.avatar}>
                          <FaUser />
                        </div>

                        <strong>
                          {employee.full_name || 'بدون اسم'}
                        </strong>
                      </div>
                    </td>

                    <td>
                      {employee.username || 'غير محدد'}
                    </td>

                    <td dir="ltr">
                      {employee.email || 'غير محدد'}
                    </td>

                    <td>
                      {employee.phone || 'غير محدد'}
                    </td>

                    <td>
                      {formatDate(employee.created_at)}
                    </td>

                    <td>
                      <button
                        type="button"
                        className={styles.detailsButton}
                        onClick={() => openEmployeeDetails(employee)}
                      >
                        <FaEye />
                        التفاصيل
                      </button>
                    </td>

                  </tr>
                ))}
              </tbody>

            </table>
          </div>

        ) : (
          <div className={styles.emptyState}>
            <FaUsers />

            <h3>
              {employees.length === 0
                ? 'لا يوجد موظفون حتى الآن'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {employees.length === 0
                ? 'ستظهر حسابات الموظفين هنا بعد تسجيلها.'
                : 'جرّبي البحث باستخدام بيانات أخرى.'}
            </p>
          </div>
        )}

      </section>

      {/* نافذة إضافة موظف */}
      {showAddModal && (
        <div
          className={styles.modalOverlay}
          onClick={closeAddModal}
        >
          <div
            className={styles.detailsModal}
            onClick={(e) => e.stopPropagation()}
          >

            <div className={styles.modalHeader}>
              <div>
                <h2>إضافة موظف جديد</h2>
                <span>أدخلي بيانات الموظف لإنشاء حسابه.</span>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={closeAddModal}
                disabled={saving}
              >
                <FaTimes />
              </button>
            </div>

            <form
              className={styles.addEmployeeForm}
              onSubmit={handleAddEmployee}
            >

              <label>
                الاسم الكامل
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleInputChange}
                  placeholder="أدخل اسم الموظف"
                  required
                />
              </label>

              <label>
                اسم المستخدم
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleInputChange}
                  placeholder="أدخل اسم المستخدم"
                  required
                />
              </label>

              <label>
                بداية البريد الإلكتروني

                <div className={styles.emailInput}>
                  <input
                    type="text"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    placeholder="employee"
                    dir="ltr"
                    required
                  />

                  <span>@demo.com</span>
                </div>

                <small>
                  سيتم إضافة النطاق تلقائيًا.
                </small>
              </label>

              <label>
                رقم الجوال
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  placeholder="05xxxxxxxx"
                  maxLength={10}
                  inputMode="numeric"
                  required
                />
              </label>

              <div className={styles.passwordNotice}>
                <strong>كلمة المرور</strong>
                <span>
                  سيتم تعيين كلمة المرور الموحدة تلقائيًا:
                  {' '}Demo@123456
                </span>
              </div>

              {error && (
                <div className={styles.errorMessage}>
                  {error}
                </div>
              )}

              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={closeAddModal}
                  disabled={saving}
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className={styles.addButton}
                  disabled={saving}
                >
                  {saving
                    ? 'جارٍ إنشاء الحساب...'
                    : 'إنشاء حساب الموظف'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* نافذة تفاصيل الموظف */}
      {selectedEmployee && (
        <div
          className={styles.modalOverlay}
          onClick={() => setSelectedEmployee(null)}
        >
          <div
            className={styles.detailsModal}
            onClick={(e) => e.stopPropagation()}
          >

            <div className={styles.modalHeader}>
              <div>
                <h2>بيانات الموظف</h2>
                <span>تفاصيل الحساب الوظيفي</span>
              </div>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setSelectedEmployee(null)}
              >
                <FaTimes />
              </button>
            </div>

            <div className={styles.profileHeader}>
              <div className={styles.largeAvatar}>
                <FaUserTie />
              </div>

              <h3>
                {selectedEmployee.full_name || 'بدون اسم'}
              </h3>

              <span>موظف</span>
            </div>

            <div className={styles.detailsList}>

              {editEmployeeError && (
                <div className={styles.errorMessage} role="alert">
                  {editEmployeeError}
                </div>
              )}

              {editingEmployee && editEmployeeForm && (
                <form className={styles.addEmployeeForm} onSubmit={saveEmployeeChanges}>
                  {[
                    ['full_name', 'الاسم الكامل', 'text'],
                    ['username', 'اسم المستخدم', 'text'],
                    ['email', 'البريد الإلكتروني', 'email'],
                    ['phone', 'رقم الجوال', 'tel'],
                  ].map(([name, label, type]) => (
                    <label key={name}>
                      {label}
                      <input
                        type={type}
                        value={editEmployeeForm[name]}
                        onChange={(event) => setEditEmployeeForm((previous) => ({
                          ...previous,
                          [name]: event.target.value,
                        }))}
                        required
                      />
                    </label>
                  ))}
                  <div className={styles.formActions}>
                    <button type="button" className={styles.cancelButton} onClick={() => setEditingEmployee(false)}>
                      إلغاء التعديل
                    </button>
                    <button type="submit" className={styles.addButton} disabled={accountActionLoading}>
                      <FaSave /> {accountActionLoading ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
                    </button>
                  </div>
                </form>
              )}

              <div className={styles.detailItem}>
                <FaUser />
                <div>
                  <span>اسم المستخدم</span>
                  <strong>
                    {selectedEmployee.username || 'غير محدد'}
                  </strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <FaEnvelope />
                <div>
                  <span>البريد الإلكتروني</span>
                  <strong dir="ltr">
                    {selectedEmployee.email || 'غير محدد'}
                  </strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <FaPhone />
                <div>
                  <span>رقم الجوال</span>
                  <strong>
                    {selectedEmployee.phone || 'غير محدد'}
                  </strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <FaCalendarAlt />
                <div>
                  <span>تاريخ الانضمام</span>
                  <strong>
                    {formatDate(selectedEmployee.created_at)}
                  </strong>
                </div>
              </div>

              <div className={styles.detailItem}>
                <FaUserTie />
                <div>
                  <span>نوع الحساب</span>
                  <strong>موظف</strong>
                </div>
              </div>

            </div>

            <div className={styles.modalFooter}>
              {!editingEmployee && (
                <>
                  <button
                    type="button"
                    className={styles.addButton}
                    onClick={() => setEditingEmployee(true)}
                    disabled={accountActionLoading}
                  >
                    <FaEdit /> تحرير
                  </button>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={deleteEmployee}
                    disabled={accountActionLoading}
                  >
                    <FaTrash /> حذف الموظف
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
              >
                إغلاق
              </button>
            </div>

          </div>
        </div>
      )}

    </main>
  );
}

export default EmployeesManagement;
