import { useEffect, useMemo, useState } from 'react';

import {
  FaUsers,
  FaSearch,
  FaSyncAlt,
  FaEye,
  FaTimes,
  FaPlus,
  FaEnvelope,
  FaPhone,
  FaIdCard,
  FaCheckCircle,
  FaExclamationCircle,
  FaCalendarAlt,
  FaCreditCard,
  FaEdit,
  FaTrash,
  FaSave,
} from 'react-icons/fa';

import { supabase } from '../lib/supabaseClient';
import styles from './CustomersManagement.module.css';
import { logActivity } from '../lib/activityLogger';
import { SYSTEM_PRICES, SUBSCRIPTION_DURATIONS } from '../utils/subscriptionCatalog';
import { manageAdminAccount } from '../lib/adminAccountApi';

const initialForm = {
  full_name: '',
  username: '',
  email: '',
  phone: '',
  system_name: '',
  duration_months: '12',
  discount_amount: '0',
};

function CustomersManagement() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [editingCustomer, setEditingCustomer] = useState(false);
  const [accountActionLoading, setAccountActionLoading] = useState(false);
  const [editCustomerForm, setEditCustomerForm] = useState(null);
  const [editCustomerError, setEditCustomerError] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const [formData, setFormData] = useState(initialForm);
  const selectedProductPrice = formData.system_name
    ? SYSTEM_PRICES[formData.system_name]
    : null;
  const selectedFinalPrice = selectedProductPrice === null
    ? null
    : Math.max(0, selectedProductPrice - Number(formData.discount_amount || 0));

  // جلب العملاء
  const fetchCustomers = async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      setErrorMessage('');

      const [profilesResult, subscriptionsResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('id, username, full_name, email, phone, role, created_at, is_active')
          .eq('role', 'customer')
          .eq('is_active', true)
          .order('created_at', { ascending: false }),
        supabase
          .from('subscriptions')
          .select('customer_id, system_name, price, discount_amount, final_price, duration_months, start_date, end_date, status, payment_status')
          .order('created_at', { ascending: false }),
      ]);

      if (profilesResult.error) throw profilesResult.error;
      if (subscriptionsResult.error) throw subscriptionsResult.error;

      const subscriptionsByCustomer = new Map();
      (subscriptionsResult.data || []).forEach((subscription) => {
        const rows = subscriptionsByCustomer.get(subscription.customer_id) || [];
        rows.push(subscription);
        subscriptionsByCustomer.set(subscription.customer_id, rows);
      });
      setCustomers((profilesResult.data || [])
        .filter((profile) => subscriptionsByCustomer.has(profile.id))
        .map((profile) => ({
          ...profile,
          subscriptions: subscriptionsByCustomer.get(profile.id),
        })));

    } catch (error) {
      console.error('Customers loading error:', error);
      setErrorMessage(
        error.message || 'حدث خطأ أثناء تحميل بيانات العملاء.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  // البحث
  const filteredCustomers = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    if (!search) return customers;

    return customers.filter((customer) =>
      [
        customer.full_name,
        customer.username,
        customer.email,
        customer.phone,
      ].some((value) =>
        String(value || '').toLowerCase().includes(search)
      )
    );
  }, [customers, searchTerm]);

  // تحديث الحقول
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'system_name' ? { discount_amount: '0' } : {}),
    }));
  };

  // فتح نموذج الإضافة
  const openAddModal = () => {
    setErrorMessage('');
    setSuccessMessage('');
    setFormData(initialForm);
    setShowAddModal(true);
  };

  // إغلاق نموذج الإضافة
  const closeAddModal = () => {
    if (saving) return;

    setShowAddModal(false);
    setFormData(initialForm);
    setErrorMessage('');
  };

  const openCustomerDetails = (customer) => {
    setSelectedCustomer(customer);
    setEditingCustomer(false);
    setEditCustomerError('');
    setEditCustomerForm({
      full_name: customer.full_name || '',
      username: customer.username || '',
      email: customer.email || '',
      phone: customer.phone || '',
    });
  };

  const saveCustomerChanges = async (event) => {
    event.preventDefault();
    if (!selectedCustomer || !editCustomerForm) return;
    setAccountActionLoading(true);
    setEditCustomerError('');
    try {
      await manageAdminAccount('update', selectedCustomer.id, editCustomerForm);
      const updated = { ...selectedCustomer, ...editCustomerForm };
      setSelectedCustomer(updated);
      setEditingCustomer(false);
      setSuccessMessage('تم تحديث بيانات العميل.');
      await fetchCustomers(true);
    } catch (error) {
      setEditCustomerError(error.message || 'تعذر تحديث بيانات العميل.');
    } finally {
      setAccountActionLoading(false);
    }
  };

  const deleteCustomer = async () => {
    if (!selectedCustomer) return;
    if (!window.confirm(`سيتم تعطيل دخول العميل ${selectedCustomer.full_name || ''} وإخفاء حسابه مع الاحتفاظ باشتراكاته وتذاكره. متابعة؟`)) return;
    setAccountActionLoading(true);
    setEditCustomerError('');
    try {
      await manageAdminAccount('delete', selectedCustomer.id);
      setSelectedCustomer(null);
      setSuccessMessage('تم تعطيل حساب العميل وإخفاؤه.');
      await fetchCustomers(true);
    } catch (error) {
      setEditCustomerError(error.message || 'تعذر حذف حساب العميل.');
    } finally {
      setAccountActionLoading(false);
    }
  };

  // إضافة عميل
  const handleAddCustomer = async (e) => {
    e.preventDefault();

    setErrorMessage('');
    setSuccessMessage('');

    const full_name = formData.full_name.trim();
    const username = formData.username.trim();
    const email = formData.email.trim().toLowerCase();
    const phone = formData.phone.trim();
    const system_name = formData.system_name;
    const duration_months = Number(formData.duration_months);
    const discount_amount = Number(formData.discount_amount);
    const productPrice = SYSTEM_PRICES[system_name];

    if (!full_name || !username || !email || !phone || !system_name) {
      setErrorMessage('يرجى تعبئة بيانات العميل واختيار النظام.');
      return;
    }

    if (!SUBSCRIPTION_DURATIONS.includes(duration_months)) {
      setErrorMessage('مدة الاشتراك يجب أن تكون 6 أو 12 شهرًا.');
      return;
    }

    if (!Number.isFinite(discount_amount) || discount_amount < 0 || discount_amount > productPrice) {
      setErrorMessage('الخصم يجب أن يكون صفرًا أو أكثر، وألا يتجاوز سعر النظام.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setErrorMessage('أدخلي بريدًا إلكترونيًا صحيحًا.');
      return;
    }

    // التحقق من رقم الجوال
    if (!/^05\d{8}$/.test(phone)) {
      setErrorMessage(
        'رقم الجوال يجب أن يبدأ بـ 05 ويتكون من 10 أرقام.'
      );
      return;
    }

    try {
      setSaving(true);

      const { data, error } = await supabase.functions.invoke(
        'create-account',
        {
          body: {
            full_name,
            username,
            email,
            phone,
            role: 'customer',
            subscription: {
              system_name,
              duration_months,
              discount_amount,
            },
          },
        }
      );

      if (error) {
        throw new Error(
          data?.error || error.message || 'تعذر إنشاء الحساب.'
        );
      }

      if (!data?.success) {
        throw new Error(
          data?.error || 'تعذر إنشاء حساب العميل.'
        );
      }
       await logActivity({
  action: 'create',
  entityType: 'customer',
  description: `تمت إضافة العميل ${full_name} إلى النظام`,
});
      setSuccessMessage(`تمت إضافة العميل واشتراكه في ${system_name} بنجاح.`);

      setFormData(initialForm);
      setShowAddModal(false);

      await fetchCustomers(true);

    } catch (error) {
      console.error('Add customer error:', error);

      setErrorMessage(
        error.message || 'حدث خطأ أثناء إضافة العميل.'
      );
    } finally {
      setSaving(false);
    }
  };

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير متوفر';

    return new Date(date).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  return (
    <div className={styles.container} dir="rtl">

      {/* عنوان الصفحة */}
      <div className={styles.pageHeader}>
        <div>
          <h2>إدارة العملاء</h2>
          <p>
            عرض وإدارة حسابات العملاء المسجلين في النظام.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.refreshButton}
            onClick={() => fetchCustomers(true)}
            disabled={refreshing}
          >
            <FaSyncAlt className={refreshing ? styles.spinning : ''} />
            تحديث
          </button>

          <button
            type="button"
            className={styles.addButton}
            onClick={openAddModal}
          >
            <FaPlus />
            إضافة عميل
          </button>
        </div>
      </div>

      {/* رسائل النظام */}
      {successMessage && (
        <div className={styles.successMessage}>
          <FaCheckCircle />
          {successMessage}

          <button
            type="button"
            onClick={() => setSuccessMessage('')}
          >
            <FaTimes />
          </button>
        </div>
      )}

      {errorMessage && !showAddModal && (
        <div className={styles.errorMessage}>
          <FaExclamationCircle />
          {errorMessage}
        </div>
      )}

      {/* الإحصائيات */}
      <section className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statInfo}>
            <span>إجمالي العملاء</span>
            <h3>{loading ? '...' : customers.length}</h3>
          </div>

          <div className={styles.statIcon}>
            <FaUsers />
          </div>
        </div>
      </section>

      {/* جدول العملاء */}
      <section className={styles.contentCard}>

        <div className={styles.tableHeader}>
          <div>
            <h3>قائمة العملاء</h3>
            <p>جميع العملاء المسجلين في المنصة.</p>
          </div>

          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث بالاسم أو اسم المستخدم أو البريد أو الجوال..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div className={styles.stateMessage}>
            جاري تحميل بيانات العملاء...
          </div>
        ) : errorMessage && customers.length === 0 ? (
          <div className={styles.stateMessage}>
            تعذر تحميل بيانات العملاء.
          </div>
        ) : (
          <>
            {filteredCustomers.length === 0 ? (
              <div className={styles.stateMessage}>
                لا توجد نتائج مطابقة للبحث.
              </div>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.customersTable}>

                  <thead>
                    <tr>
                      <th>العميل</th>
                      <th>اسم المستخدم</th>
                      <th>البريد الإلكتروني</th>
                      <th>رقم الجوال</th>
                      <th>تاريخ التسجيل</th>
                      <th>الإجراء</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredCustomers.map((customer) => (
                      <tr key={customer.id}>

                        <td>
                          <div className={styles.customerName}>
                            <div className={styles.avatar}>
                              {customer.full_name?.charAt(0) || 'ع'}
                            </div>

                            <span>
                              {customer.full_name || 'بدون اسم'}
                            </span>
                          </div>
                        </td>

                        <td>
                          {customer.username || '-'}
                        </td>

                        <td dir="ltr">
                          {customer.email || '-'}
                        </td>

                        <td>
                          {customer.phone || '-'}
                        </td>

                        <td>
                          {formatDate(customer.created_at)}
                        </td>

                        <td>
                          <button
                            type="button"
                            className={styles.detailsButton}
                            onClick={() => openCustomerDetails(customer)}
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
            )}
          </>
        )}

        <div className={styles.tableFooter}>
          إجمالي النتائج: {filteredCustomers.length}
        </div>

      </section>

      {/* نافذة إضافة عميل */}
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
                <h3>إضافة عميل جديد</h3>
                <p>أدخل بيانات العميل لإنشاء حساب جديد.</p>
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

            <form onSubmit={handleAddCustomer}>

              <div className={styles.modalBody}>

                {errorMessage && (
                  <div className={styles.errorMessage}>
                    <FaExclamationCircle />
                    {errorMessage}
                  </div>
                )}

                <div className={styles.formGrid}>

                  <label className={styles.formField}>
                    الاسم الكامل
                    <input
                      type="text"
                      name="full_name"
                      value={formData.full_name}
                      onChange={handleChange}
                      placeholder="أدخل الاسم الكامل"
                      required
                    />
                  </label>

                  <label className={styles.formField}>
                    اسم المستخدم
                    <input
                      type="text"
                      name="username"
                      value={formData.username}
                      onChange={handleChange}
                      placeholder="أدخل اسم المستخدم"
                      required
                    />
                  </label>

                  <label className={styles.formField}>
                    البريد الإلكتروني
                    <input
                      type="email"
                      name="email"
                      value={formData.email}
                      onChange={handleChange}
                      placeholder="customer@example.com"
                      dir="ltr"
                      required
                    />
                  </label>

                  <label className={styles.formField}>
                    رقم الجوال
                    <input
                      type="tel"
                      name="phone"
                      value={formData.phone}
                      onChange={handleChange}
                      placeholder="05xxxxxxxx"
                      maxLength={10}
                      inputMode="numeric"
                      required
                    />
                  </label>

                  <label className={styles.formField}>
                    النظام المشترك به
                    <select
                      name="system_name"
                      value={formData.system_name}
                      onChange={handleChange}
                      required
                    >
                      <option value="">اختاري النظام</option>
                      {Object.entries(SYSTEM_PRICES).map(([system, price]) => (
                        <option key={system} value={system}>
                          {system} — {Number(price).toLocaleString('en-US')} ر.س
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={styles.formField}>
                    مدة الاشتراك
                    <select
                      name="duration_months"
                      value={formData.duration_months}
                      onChange={handleChange}
                      required
                    >
                      {SUBSCRIPTION_DURATIONS.map((months) => (
                        <option key={months} value={months}>
                          {months} {months === 6 ? 'أشهر' : 'شهرًا'}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className={styles.formField}>
                    الخصم (ر.س)
                    <input
                      type="number"
                      name="discount_amount"
                      min="0"
                      max={selectedProductPrice ?? 0}
                      step="0.01"
                      value={formData.discount_amount}
                      onChange={handleChange}
                      required
                    />
                    <small>
                      السعر قبل الخصم: {selectedProductPrice === null ? 'اختاري نظامًا' : `${Number(selectedProductPrice).toLocaleString('en-US')} ر.س`}
                    </small>
                  </label>

                  <label className={styles.formField}>
                    السعر بعد الخصم (ر.س)
                    <input
                      type="text"
                      value={selectedFinalPrice === null
                        ? 'اختاري نظامًا'
                        : `${selectedFinalPrice.toLocaleString('en-US')} ر.س`}
                      readOnly
                      aria-readonly="true"
                    />
                  </label>

                </div>

                <div className={styles.passwordNotice}>
                  <FaCheckCircle />
                  <span>
                    سيتم إنشاء الحساب بكلمة المرور الموحدة:
                    {' '}Demo@123456
                  </span>
                </div>

              </div>

              <div className={styles.modalFooter}>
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
                    : 'إنشاء الحساب'}
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* نافذة تفاصيل العميل */}
      {selectedCustomer && (
        <div
          className={styles.modalOverlay}
          onClick={() => setSelectedCustomer(null)}
        >
          <div
            className={styles.detailsModal}
            onClick={(e) => e.stopPropagation()}
          >

            <div className={styles.modalHeader}>
              <h3>تفاصيل العميل</h3>

              <button
                type="button"
                className={styles.closeButton}
                onClick={() => setSelectedCustomer(null)}
              >
                <FaTimes />
              </button>
            </div>

            <div className={styles.modalBody}>

              <div className={styles.profileSection}>
                <div className={styles.largeAvatar}>
                  {selectedCustomer.full_name?.charAt(0) || 'ع'}
                </div>

                <h3>
                  {selectedCustomer.full_name || 'بدون اسم'}
                </h3>

                <span className={styles.roleBadge}>
                  عميل
                </span>
              </div>

              {editCustomerError && (
                <div className={styles.errorMessage} role="alert">
                  <FaExclamationCircle />
                  {editCustomerError}
                </div>
              )}

              {editingCustomer && editCustomerForm && (
                <form className={styles.formGrid} onSubmit={saveCustomerChanges}>
                  {[
                    ['full_name', 'الاسم الكامل', 'text'],
                    ['username', 'اسم المستخدم', 'text'],
                    ['email', 'البريد الإلكتروني', 'email'],
                    ['phone', 'رقم الجوال', 'tel'],
                  ].map(([name, label, type]) => (
                    <label className={styles.formField} key={name}>
                      {label}
                      <input
                        type={type}
                        name={name}
                        value={editCustomerForm[name]}
                        onChange={(event) => setEditCustomerForm((previous) => ({
                          ...previous,
                          [name]: event.target.value,
                        }))}
                        required
                      />
                    </label>
                  ))}
                  <div className={styles.modalFooter}>
                    <button type="button" className={styles.cancelButton} onClick={() => setEditingCustomer(false)}>
                      إلغاء التعديل
                    </button>
                    <button type="submit" className={styles.addButton} disabled={accountActionLoading}>
                      <FaSave /> {accountActionLoading ? 'جارٍ الحفظ...' : 'حفظ التغييرات'}
                    </button>
                  </div>
                </form>
              )}

              <div className={styles.detailsGrid}>

                <div className={styles.detailItem}>
                  <FaIdCard />
                  <div>
                    <span>اسم المستخدم</span>
                    <strong>
                      {selectedCustomer.username || '-'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaEnvelope />
                  <div>
                    <span>البريد الإلكتروني</span>
                    <strong dir="ltr">
                      {selectedCustomer.email || '-'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaPhone />
                  <div>
                    <span>رقم الجوال</span>
                    <strong>
                      {selectedCustomer.phone || '-'}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaCalendarAlt />
                  <div>
                    <span>تاريخ التسجيل</span>
                    <strong>
                      {formatDate(selectedCustomer.created_at)}
                    </strong>
                  </div>
                </div>

                <div className={styles.detailItem}>
                  <FaCreditCard />
                  <div>
                    <span>إجمالي الدفع</span>
                    <strong>
                      {(selectedCustomer.subscriptions || []).reduce(
                        (total, subscription) => total + Number(subscription.final_price ?? subscription.price ?? 0),
                        0
                      ).toLocaleString('en-US')} ر.س
                    </strong>
                  </div>
                </div>

              </div>

              {(selectedCustomer.subscriptions || []).length > 0 && (
                <div className={styles.customerSubscriptions}>
                  <h4>الأنظمة المشتركة بها</h4>
                  {selectedCustomer.subscriptions.map((subscription) => (
                    <div className={styles.customerSubscriptionRow} key={`${subscription.system_name}-${subscription.start_date}`}>
                      <span>{subscription.system_name}</span>
                      <strong>{Number(subscription.final_price ?? subscription.price ?? 0).toLocaleString('en-US')} ر.س</strong>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              {!editingCustomer && (
                <>
                  <button
                    type="button"
                    className={styles.addButton}
                    onClick={() => setEditingCustomer(true)}
                    disabled={accountActionLoading}
                  >
                    <FaEdit /> تحرير
                  </button>
                  <button
                    type="button"
                    className={styles.deleteButton}
                    onClick={deleteCustomer}
                    disabled={accountActionLoading}
                  >
                    <FaTrash /> حذف العميل
                  </button>
                </>
              )}
              <button
                type="button"
                className={styles.cancelButton}
                onClick={() => setSelectedCustomer(null)}
              >
                إغلاق
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}

export default CustomersManagement;
