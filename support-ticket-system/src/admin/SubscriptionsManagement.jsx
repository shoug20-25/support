import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import styles from './SubscriptionsManagement.module.css';
import { logActivity } from '../lib/activityLogger';

const SYSTEM_PRICES = {
  'النظام المحاسبي والفوترة الإلكترونية': 575,
  'تيلكس': null,
  'أطلس': null,
  'أثر': null,
};

const STATUS_LABELS = {
  pending: 'معلق',
  active: 'نشط',
  expired: 'منتهي',
  cancelled: 'ملغي',
};

const PAYMENT_LABELS = {
  pending: 'بانتظار الدفع',
  paid: 'مدفوع',
  failed: 'فشل الدفع',
};

const INITIAL_FORM = {
  customer_id: '',
  system_name: '',
  discount_amount: '0',
  duration_months: '12',
  start_date: '',
  end_date: '',
  status: 'pending',
  payment_status: 'pending',
  notes: '',
};

const SubscriptionsManagement = () => {
  const [subscriptions, setSubscriptions] = useState([]);
  const [customers, setCustomers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedSubscription, setSelectedSubscription] = useState(null);

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState(INITIAL_FORM);

  // السعر الأساسي حسب النظام
  const selectedSystemPrice = formData.system_name
    ? SYSTEM_PRICES[formData.system_name]
    : null;

  const discount = Number(formData.discount_amount || 0);

  const finalPrice =
    selectedSystemPrice !== null
      ? Math.max(0, selectedSystemPrice - discount)
      : null;

  // جلب البيانات
  const fetchData = async () => {
    setLoading(true);
    setError('');

    try {
      const [subscriptionsResult, customersResult] = await Promise.all([
        supabase
          .from('subscriptions')
          .select('*')
          .order('created_at', { ascending: false }),

        supabase
          .from('profiles')
          .select('id, username, full_name, phone')
          .eq('role', 'customer')
          .order('full_name', { ascending: true }),
      ]);

      if (subscriptionsResult.error) {
        throw subscriptionsResult.error;
      }

      if (customersResult.error) {
        throw customersResult.error;
      }

      setSubscriptions(subscriptionsResult.data || []);
      setCustomers(customersResult.data || []);
    } catch (err) {
      console.error('Fetch subscriptions error:', err);
      setError('تعذر تحميل البيانات. تأكدي من صلاحيات الوصول.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ربط الاشتراكات بالعملاء
  const subscriptionsWithCustomers = useMemo(() => {
    return subscriptions.map((subscription) => {
      const customer = customers.find(
        (item) => item.id === subscription.customer_id
      );

      return {
        ...subscription,
        customer_name: customer?.full_name || 'عميل غير معروف',
        customer_phone: customer?.phone || '—',
        customer_username: customer?.username || '—',
      };
    });
  }, [subscriptions, customers]);

  // الإحصائيات
  const stats = useMemo(() => ({
    total: subscriptions.length,
    active: subscriptions.filter((item) => item.status === 'active').length,
    pending: subscriptions.filter((item) => item.status === 'pending').length,
    expired: subscriptions.filter(
      (item) =>
        item.status === 'expired' ||
        (item.end_date &&
          item.end_date < new Date().toISOString().slice(0, 10))
    ).length,
  }), [subscriptions]);

  // البحث والفلترة
  const filteredSubscriptions = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();

    return subscriptionsWithCustomers.filter((item) => {
      const matchesSearch =
        item.customer_name.toLowerCase().includes(search) ||
        item.system_name?.toLowerCase().includes(search) ||
        item.customer_username.toLowerCase().includes(search) ||
        item.customer_phone.includes(search);

      const matchesStatus =
        statusFilter === 'all' || item.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [subscriptionsWithCustomers, searchTerm, statusFilter]);

  // تنسيق التاريخ
  const formatDate = (date) => {
    if (!date) return 'غير محدد';

    return new Date(`${date}T00:00:00`).toLocaleDateString('ar-SA', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  // تنسيق السعر
  const formatPrice = (price) => {
    return `${Number(price || 0).toLocaleString('en-US')} ر.س`;
  };

  // حساب تاريخ الانتهاء
  const calculateEndDate = (startDate, months) => {
    if (!startDate || !months) return '';

    const date = new Date(`${startDate}T00:00:00`);
    const originalDay = date.getDate();

    date.setDate(1);
    date.setMonth(date.getMonth() + Number(months));

    const lastDay = new Date(
      date.getFullYear(),
      date.getMonth() + 1,
      0
    ).getDate();

    date.setDate(Math.min(originalDay, lastDay));

    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0'),
    ].join('-');
  };

  // تغيير حقول النموذج
  const handleFormChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => {
      const updated = {
        ...previous,
        [name]: value,
      };

      if (name === 'system_name') {
        updated.discount_amount = '0';
      }

      if (name === 'start_date' || name === 'duration_months') {
        updated.end_date = calculateEndDate(
          updated.start_date,
          updated.duration_months
        );
      }

      return updated;
    });

    setFormError('');
  };

  // إعادة ضبط النموذج
  const resetForm = () => {
    setFormData(INITIAL_FORM);
    setFormError('');
  };

  // فتح نافذة الإضافة
  const openAddModal = () => {
    resetForm();
    setShowAddModal(true);
  };

  // إضافة اشتراك
  const handleAddSubscription = async (e) => {
    e.preventDefault();
    setFormError('');

    if (
      !formData.customer_id ||
      !formData.system_name ||
      !formData.start_date ||
      !formData.duration_months
    ) {
      setFormError('يرجى تعبئة جميع الحقول المطلوبة.');
      return;
    }

    const originalPrice = SYSTEM_PRICES[formData.system_name];

    if (originalPrice === null || originalPrice === undefined) {
      setFormError('سعر هذا النظام غير محدد حتى الآن.');
      return;
    }

    const discountAmount = Number(formData.discount_amount);
    const duration = Number(formData.duration_months);

    if (
      !Number.isFinite(discountAmount) ||
      discountAmount < 0 ||
      discountAmount > originalPrice
    ) {
      setFormError('الخصم يجب أن يكون بين صفر والسعر الأساسي.');
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setFormError('مدة الاشتراك يجب أن تكون عددًا صحيحًا أكبر من صفر.');
      return;
    }

    const endDate = calculateEndDate(formData.start_date, duration);

    if (!endDate || endDate <= formData.start_date) {
      setFormError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    const calculatedFinalPrice = originalPrice - discountAmount;

    setSaving(true);

    try {
      const { error: insertError } = await supabase
        .from('subscriptions')
        .insert({
          customer_id: formData.customer_id,
          system_name: formData.system_name,
          price: originalPrice,
          discount_amount: discountAmount,
          final_price: calculatedFinalPrice,
          duration_months: duration,
          start_date: formData.start_date,
          end_date: endDate,
          status: formData.status,
          payment_status: formData.payment_status,
          notes: formData.notes.trim() || null,
        });

      if (insertError) {
  console.error('Subscription insert error:', insertError);
  setFormError('تعذرت إضافة الاشتراك. تأكدي من صلاحيات المدير والبيانات.');
  return;
}

// تسجيل النشاط بعد نجاح الإضافة
await logActivity({
  action: 'create',
  entityType: 'subscription',
  description: `تم إنشاء اشتراك جديد للعميل في نظام ${formData.system_name}`,
});

setShowAddModal(false);
resetForm();
await fetchData();

} catch (err) {
  console.error('Add subscription error:', err);
  setFormError('تعذرت إضافة الاشتراك. تأكدي من تنفيذ تعديلات قاعدة البيانات والصلاحيات.');
} finally {
  setSaving(false);
}
  };

  return (
    <div className={styles.container} dir="rtl">

      {/* رأس الصفحة */}
      <div className={styles.pageHeader}>
        <div>
          <h2>إدارة الاشتراكات</h2>
          <p>متابعة اشتراكات العملاء والأنظمة المقدمة من ماتركس</p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.refreshButton}
            onClick={fetchData}
            disabled={loading}
          >
            ↻ تحديث
          </button>

          <button
            className={styles.addButton}
            onClick={openAddModal}
          >
            + إضافة اشتراك
          </button>
        </div>
      </div>

      {/* الإحصائيات */}
      <div className={styles.statsGrid}>
        <div className={styles.statCard}>
          <div>
            <span>إجمالي الاشتراكات</span>
            <h3>{stats.total}</h3>
          </div>
          <div className={styles.statIcon}>📋</div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>الاشتراكات النشطة</span>
            <h3>{stats.active}</h3>
          </div>
          <div className={`${styles.statIcon} ${styles.greenIcon}`}>✓</div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>الاشتراكات المعلقة</span>
            <h3>{stats.pending}</h3>
          </div>
          <div className={`${styles.statIcon} ${styles.orangeIcon}`}>◷</div>
        </div>

        <div className={styles.statCard}>
          <div>
            <span>الاشتراكات المنتهية</span>
            <h3>{stats.expired}</h3>
          </div>
          <div className={`${styles.statIcon} ${styles.redIcon}`}>!</div>
        </div>
      </div>

      {/* جدول الاشتراكات */}
      <div className={styles.contentCard}>
        <div className={styles.tableHeader}>
          <div>
            <h3>قائمة الاشتراكات</h3>
            <p>عرض ومتابعة اشتراكات العملاء</p>
          </div>

          <div className={styles.filters}>
            <div className={styles.searchBox}>
              <span>⌕</span>
              <input
                type="text"
                placeholder="ابحث باسم العميل أو النظام..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            <select
              className={styles.statusFilter}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">كل الحالات</option>
              <option value="active">نشط</option>
              <option value="pending">معلق</option>
              <option value="expired">منتهي</option>
              <option value="cancelled">ملغي</option>
            </select>
          </div>
        </div>

        {error && (
          <div className={styles.errorMessage}>
            {error}
            <button onClick={fetchData}>إعادة المحاولة</button>
          </div>
        )}

        {loading ? (
          <div className={styles.stateMessage}>
            جاري تحميل الاشتراكات...
          </div>
        ) : !error && filteredSubscriptions.length === 0 ? (
          <div className={styles.emptyState}>
            <div>📋</div>
            <h3>
              {subscriptions.length === 0
                ? 'لا توجد اشتراكات حتى الآن'
                : 'لا توجد نتائج مطابقة'}
            </h3>
            <p>
              {subscriptions.length === 0
                ? 'ابدئي بإضافة أول اشتراك للعميل.'
                : 'جرّبي تغيير كلمات البحث أو الفلتر.'}
            </p>
            {subscriptions.length === 0 && (
              <button onClick={openAddModal}>
                + إضافة اشتراك
              </button>
            )}
          </div>
        ) : !error ? (
          <div className={styles.tableWrapper}>
            <table className={styles.subscriptionsTable}>
              <thead>
                <tr>
                  <th>العميل</th>
                  <th>النظام</th>
                  <th>تاريخ البداية</th>
                  <th>تاريخ الانتهاء</th>
                  <th>السعر النهائي</th>
                  <th>حالة الاشتراك</th>
                  <th>التفاصيل</th>
                </tr>
              </thead>

              <tbody>
                {filteredSubscriptions.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <div className={styles.customerName}>
                        <div className={styles.avatar}>
                          {item.customer_name.charAt(0)}
                        </div>
                        <span>{item.customer_name}</span>
                      </div>
                    </td>

                    <td>{item.system_name}</td>
                    <td>{formatDate(item.start_date)}</td>
                    <td>{formatDate(item.end_date)}</td>

                    <td className={styles.price}>
                      {formatPrice(
                        item.final_price ?? item.price
                      )}
                    </td>

                    <td>
                      <span
                        className={`${styles.statusBadge} ${
                          styles[item.status] || ''
                        }`}
                      >
                        {STATUS_LABELS[item.status] || item.status}
                      </span>
                    </td>

                    <td>
                      <button
                        className={styles.detailsButton}
                        onClick={() => setSelectedSubscription(item)}
                      >
                        عرض التفاصيل
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        {!loading && !error && subscriptions.length > 0 && (
          <div className={styles.tableFooter}>
            عرض {filteredSubscriptions.length} من أصل {subscriptions.length} اشتراك
          </div>
        )}
      </div>

      {/* نافذة إضافة اشتراك */}
      {showAddModal && (
        <div
          className={styles.modalOverlay}
          onClick={() => !saving && setShowAddModal(false)}
        >
          <div
            className={styles.formModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3>إضافة اشتراك جديد</h3>
                <p>أدخلي بيانات اشتراك العميل</p>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setShowAddModal(false)}
                disabled={saving}
                type="button"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleAddSubscription}>
              <div className={styles.formBody}>

                <div className={styles.formGroup}>
                  <label>العميل *</label>
                  <select
                    name="customer_id"
                    value={formData.customer_id}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">اختاري العميل</option>
                    {customers.map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.full_name ||
                          customer.username ||
                          customer.phone ||
                          customer.id}
                      </option>
                    ))}
                  </select>

                  {customers.length === 0 && (
                    <small>لا يوجد عملاء مسجلون في النظام.</small>
                  )}
                </div>

                <div className={styles.formGroup}>
                  <label>النظام *</label>
                  <select
                    name="system_name"
                    value={formData.system_name}
                    onChange={handleFormChange}
                    required
                  >
                    <option value="">اختاري النظام</option>

                    {Object.entries(SYSTEM_PRICES).map(([system, price]) => (
                      <option
                        key={system}
                        value={system}
                        disabled={price === null}
                      >
                        {system}
                        {price === null
                          ? ' - السعر غير محدد'
                          : ` - ${price} ريال`}
                      </option>
                    ))}
                  </select>

                  <small className={styles.helperText}>
                    الأنظمة التي لم يُحدد سعرها لن تكون متاحة للإضافة.
                  </small>
                </div>

                {/* الأسعار والخصم */}
                <div className={styles.priceSummary}>
                  <div>
                    <span>السعر الأساسي</span>
                    <strong>
                      {selectedSystemPrice !== null
                        ? formatPrice(selectedSystemPrice)
                        : '—'}
                    </strong>
                  </div>

                  <div>
                    <span>الخصم</span>
                    <strong className={styles.discountValue}>
                      {formatPrice(discount || 0)}
                    </strong>
                  </div>

                  <div className={styles.finalPriceBox}>
                    <span>السعر النهائي</span>
                    <strong>
                      {finalPrice !== null
                        ? formatPrice(finalPrice)
                        : '—'}
                    </strong>
                  </div>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>قيمة الخصم (ريال)</label>
                    <input
                      type="number"
                      name="discount_amount"
                      min="0"
                      max={selectedSystemPrice ?? 0}
                      step="0.01"
                      value={formData.discount_amount}
                      onChange={handleFormChange}
                      disabled={selectedSystemPrice === null}
                    />
                    <small className={styles.helperText}>
                      لا يمكن أن يتجاوز الخصم السعر الأساسي.
                    </small>
                  </div>

                  <div className={styles.formGroup}>
                    <label>مدة الاشتراك بالأشهر *</label>
                    <input
                      type="number"
                      name="duration_months"
                      min="1"
                      step="1"
                      value={formData.duration_months}
                      onChange={handleFormChange}
                      required
                    />
                  </div>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>تاريخ البداية *</label>
                    <input
                      type="date"
                      name="start_date"
                      value={formData.start_date}
                      onChange={handleFormChange}
                      required
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label>تاريخ الانتهاء</label>
                    <input
                      type="date"
                      value={formData.end_date}
                      readOnly
                    />
                  </div>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>حالة الاشتراك</label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleFormChange}
                    >
                      <option value="pending">معلق</option>
                      <option value="active">نشط</option>
                      <option value="expired">منتهي</option>
                      <option value="cancelled">ملغي</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label>حالة الدفع</label>
                    <select
                      name="payment_status"
                      value={formData.payment_status}
                      onChange={handleFormChange}
                    >
                      <option value="pending">بانتظار الدفع</option>
                      <option value="paid">مدفوع</option>
                      <option value="failed">فشل الدفع</option>
                    </select>
                  </div>
                </div>

                <div className={styles.formGroup}>
                  <label>ملاحظات</label>
                  <textarea
                    name="notes"
                    rows="3"
                    placeholder="أي ملاحظات إضافية..."
                    value={formData.notes}
                    onChange={handleFormChange}
                  />
                </div>

                {formError && (
                  <div className={styles.formError}>
                    {formError}
                  </div>
                )}
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelButton}
                  onClick={() => setShowAddModal(false)}
                  disabled={saving}
                >
                  إلغاء
                </button>

                <button
                  type="submit"
                  className={styles.saveButton}
                  disabled={
                    saving ||
                    customers.length === 0 ||
                    selectedSystemPrice === null
                  }
                >
                  {saving ? 'جاري الحفظ...' : 'حفظ الاشتراك'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* نافذة تفاصيل الاشتراك */}
      {selectedSubscription && (
        <div
          className={styles.modalOverlay}
          onClick={() => setSelectedSubscription(null)}
        >
          <div
            className={styles.detailsModal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <div>
                <h3>تفاصيل الاشتراك</h3>
                <p>معلومات اشتراك العميل</p>
              </div>

              <button
                className={styles.closeButton}
                onClick={() => setSelectedSubscription(null)}
                type="button"
              >
                ×
              </button>
            </div>

            <div className={styles.detailsBody}>
              <div className={styles.detailProfile}>
                <div className={styles.largeAvatar}>
                  {selectedSubscription.customer_name.charAt(0)}
                </div>

                <h3>{selectedSubscription.customer_name}</h3>

                <span
                  className={`${styles.statusBadge} ${
                    styles[selectedSubscription.status] || ''
                  }`}
                >
                  {STATUS_LABELS[selectedSubscription.status] ||
                    selectedSubscription.status}
                </span>
              </div>

              <div className={styles.detailsGrid}>
                <div className={styles.detailItem}>
                  <span>النظام</span>
                  <strong>{selectedSubscription.system_name}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>السعر الأساسي</span>
                  <strong>{formatPrice(selectedSubscription.price)}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>قيمة الخصم</span>
                  <strong className={styles.discountValue}>
                    {formatPrice(selectedSubscription.discount_amount)}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>السعر النهائي</span>
                  <strong className={styles.finalDetailPrice}>
                    {formatPrice(
                      selectedSubscription.final_price ??
                      selectedSubscription.price
                    )}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>مدة الاشتراك</span>
                  <strong>{selectedSubscription.duration_months} شهر</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>تاريخ البداية</span>
                  <strong>{formatDate(selectedSubscription.start_date)}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>تاريخ الانتهاء</span>
                  <strong>{formatDate(selectedSubscription.end_date)}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>حالة الدفع</span>
                  <strong>
                    {PAYMENT_LABELS[selectedSubscription.payment_status] ||
                      selectedSubscription.payment_status}
                  </strong>
                </div>

                <div className={styles.detailItem}>
                  <span>رقم جوال العميل</span>
                  <strong>{selectedSubscription.customer_phone}</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>تاريخ إنشاء السجل</span>
                  <strong>
                    {formatDate(
                      selectedSubscription.created_at?.slice(0, 10)
                    )}
                  </strong>
                </div>
              </div>

              {selectedSubscription.notes && (
                <div className={styles.notesBox}>
                  <span>الملاحظات</span>
                  <p>{selectedSubscription.notes}</p>
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button
                className={styles.saveButton}
                onClick={() => setSelectedSubscription(null)}
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SubscriptionsManagement;
