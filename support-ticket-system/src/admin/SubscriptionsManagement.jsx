import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import styles from './SubscriptionsManagement.module.css';

const SYSTEMS = [
  'النظام المحاسبي والفوترة الإلكترونية',
  'تيلكس',
  'أطلس',
  'أثر',
];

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

  const [formData, setFormData] = useState({
    customer_id: '',
    system_name: '',
    price: '',
    duration_months: '12',
    start_date: '',
    end_date: '',
    status: 'pending',
    payment_status: 'pending',
    notes: '',
  });

  // جلب الاشتراكات والعملاء
  const fetchData = async () => {
    setLoading(true);
    setError('');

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
      console.error(subscriptionsResult.error);
      setError('تعذر تحميل الاشتراكات. تأكدي من صلاحيات الوصول.');
      setSubscriptions([]);
    } else {
      setSubscriptions(subscriptionsResult.data || []);
    }

    if (customersResult.error) {
      console.error(customersResult.error);
      setError((previous) =>
        previous || 'تعذر تحميل قائمة العملاء.'
      );
      setCustomers([]);
    } else {
      setCustomers(customersResult.data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ربط الاشتراكات بأسماء العملاء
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
  const stats = useMemo(() => {
    return {
      total: subscriptions.length,
      active: subscriptions.filter((item) => item.status === 'active').length,
      pending: subscriptions.filter((item) => item.status === 'pending').length,
      expired: subscriptions.filter(
        (item) =>
          item.status === 'expired' ||
          (item.end_date && item.end_date < new Date().toISOString().slice(0, 10))
      ).length,
    };
  }, [subscriptions]);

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

  // حساب تاريخ الانتهاء تلقائيًا
  const calculateEndDate = (startDate, months) => {
    if (!startDate || !months) return '';

    const date = new Date(`${startDate}T00:00:00`);
    date.setMonth(date.getMonth() + Number(months));

    return date.toISOString().slice(0, 10);
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;

    setFormData((previous) => {
      const updated = {
        ...previous,
        [name]: value,
      };

      if (name === 'start_date' || name === 'duration_months') {
        updated.end_date = calculateEndDate(
          updated.start_date,
          updated.duration_months
        );
      }

      return updated;
    });
  };

  const resetForm = () => {
    setFormData({
      customer_id: '',
      system_name: '',
      price: '',
      duration_months: '12',
      start_date: '',
      end_date: '',
      status: 'pending',
      payment_status: 'pending',
      notes: '',
    });

    setFormError('');
  };

  // فتح نموذج الإضافة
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
      formData.price === '' ||
      !formData.duration_months ||
      !formData.start_date
    ) {
      setFormError('يرجى تعبئة جميع الحقول المطلوبة.');
      return;
    }

    const price = Number(formData.price);
    const duration = Number(formData.duration_months);

    if (!Number.isFinite(price) || price < 0) {
      setFormError('أدخلي سعرًا صحيحًا.');
      return;
    }

    if (!Number.isInteger(duration) || duration <= 0) {
      setFormError('مدة الاشتراك يجب أن تكون عددًا صحيحًا أكبر من صفر.');
      return;
    }

    if (formData.end_date <= formData.start_date) {
      setFormError('تاريخ الانتهاء يجب أن يكون بعد تاريخ البداية.');
      return;
    }

    setSaving(true);

    const { error: insertError } = await supabase
      .from('subscriptions')
      .insert([
        {
          customer_id: formData.customer_id,
          system_name: formData.system_name,
          price,
          duration_months: duration,
          start_date: formData.start_date,
          end_date: formData.end_date,
          status: formData.status,
          payment_status: formData.payment_status,
          notes: formData.notes.trim() || null,
        },
      ]);

    setSaving(false);

    if (insertError) {
      console.error('Subscription insert error:', insertError);
      setFormError('تعذرت إضافة الاشتراك. تأكدي من صلاحيات المدير والبيانات.');
      return;
    }

    setShowAddModal(false);
    resetForm();
    await fetchData();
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
                  <th>تاريخ التفعيل</th>
                  <th>تاريخ الانتهاء</th>
                  <th>قيمة الاشتراك</th>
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
                      {Number(item.price).toLocaleString('en-US')} ر.س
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
                        {customer.full_name || customer.username || customer.phone || customer.id}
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
                    {SYSTEMS.map((system) => (
                      <option key={system} value={system}>
                        {system}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.formRow}>
                  <div className={styles.formGroup}>
                    <label>قيمة الاشتراك (ريال) *</label>
                    <input
                      type="number"
                      name="price"
                      min="0"
                      step="0.01"
                      placeholder="مثال: 575"
                      value={formData.price}
                      onChange={handleFormChange}
                      required
                    />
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
                    <label>تاريخ التفعيل *</label>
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
                      name="end_date"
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
                  <div className={styles.formError}>{formError}</div>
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
                  disabled={saving || customers.length === 0}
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
                  <span>قيمة الاشتراك</span>
                  <strong>{Number(selectedSubscription.price).toLocaleString('en-US')} ريال</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>مدة الاشتراك</span>
                  <strong>{selectedSubscription.duration_months} شهر</strong>
                </div>

                <div className={styles.detailItem}>
                  <span>تاريخ التفعيل</span>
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
                  <strong>{formatDate(selectedSubscription.created_at?.slice(0, 10))}</strong>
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