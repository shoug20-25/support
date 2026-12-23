import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import styles from './SubscriptionsManagement.module.css';
import { logActivity } from '../lib/activityLogger';
import { SYSTEM_PRICES, calculateSubscriptionEndDate } from '../utils/subscriptionCatalog';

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
  plans: [],
  status: 'pending',
  payment_status: 'pending',
  notes: '',
};

const toDateInputValue = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const addDays = (dateValue, days) => {
  const date = new Date(`${dateValue}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toDateInputValue(date);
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
  const [editingSelectedSubscription, setEditingSelectedSubscription] = useState(false);
  const [subscriptionStatusForm, setSubscriptionStatusForm] = useState({ status: '', payment_status: '' });

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const [formData, setFormData] = useState(INITIAL_FORM);
  const [systemToAdd, setSystemToAdd] = useState('');
  const formTotal = formData.plans.reduce((total, plan) => {
    const price = Number(SYSTEM_PRICES[plan.system_name] || 0);
    return total + Math.max(0, price - Number(plan.discount_amount || 0));
  }, 0);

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
          .eq('is_active', true)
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

  const suggestedStartDate = (customerId, systemName) => {
    const today = toDateInputValue(new Date());
    const previousEndDates = subscriptions
      .filter((item) => item.customer_id === customerId && item.system_name === systemName)
      .map((item) => item.end_date)
      .filter((date) => date && date >= today)
      .sort();
    if (!previousEndDates.length) return today;
    const nextStart = addDays(previousEndDates[previousEndDates.length - 1], 1);
    return nextStart > today ? nextStart : today;
  };

  const handleFormChange = (event) => {
    const { name, value } = event.target;
    setFormData((previous) => {
      if (name === 'customer_id') {
        return {
          ...previous,
          customer_id: value,
          plans: previous.plans.map((plan) => {
            const start_date = value
              ? suggestedStartDate(value, plan.system_name)
              : toDateInputValue(new Date());
            return {
              ...plan,
              start_date,
              end_date: calculateSubscriptionEndDate(start_date, plan.duration_months),
            };
          }),
        };
      }
      return { ...previous, [name]: value };
    });
    setFormError('');
  };

  const addSystemToSubscription = () => {
    if (!systemToAdd) return;
    if (formData.plans.some((plan) => plan.system_name === systemToAdd)) {
      setFormError('النظام مضاف بالفعل. اختاري نظامًا آخر أو احذفيه أولًا.');
      return;
    }
    const start_date = formData.customer_id
      ? suggestedStartDate(formData.customer_id, systemToAdd)
      : toDateInputValue(new Date());
    const plan = {
      system_name: systemToAdd,
      discount_amount: '0',
      duration_months: '12',
      start_date,
      end_date: calculateSubscriptionEndDate(start_date, 12),
    };
    setFormData((previous) => ({ ...previous, plans: [...previous.plans, plan] }));
    setSystemToAdd('');
    setFormError('');
  };

  const updatePlan = (systemName, field, value) => {
    setFormData((previous) => ({
      ...previous,
      plans: previous.plans.map((plan) => {
        if (plan.system_name !== systemName) return plan;
        const updated = { ...plan, [field]: value };
        if (field === 'duration_months' || field === 'start_date') {
          updated.end_date = calculateSubscriptionEndDate(updated.start_date, updated.duration_months);
        }
        return updated;
      }),
    }));
    setFormError('');
  };

  // إعادة ضبط النموذج
  const resetForm = () => {
    setFormData({ ...INITIAL_FORM, plans: [] });
    setSystemToAdd('');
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

    if (!formData.customer_id || formData.plans.length === 0) {
      setFormError('اختاري العميل وأضيفي نظامًا واحدًا على الأقل.');
      return;
    }

    const subscriptionRows = [];
    for (const plan of formData.plans) {
      const originalPrice = SYSTEM_PRICES[plan.system_name];
      const discountAmount = Number(plan.discount_amount);
      const duration = Number(plan.duration_months);
      const endDate = calculateSubscriptionEndDate(plan.start_date, duration);

      if (originalPrice === undefined || originalPrice === null) {
        setFormError(`سعر نظام ${plan.system_name} غير محدد.`);
        return;
      }
      if (!Number.isFinite(discountAmount) || discountAmount < 0 || discountAmount > originalPrice) {
        setFormError(`خصم نظام ${plan.system_name} يجب أن يكون بين صفر والسعر الأساسي.`);
        return;
      }
      if (![6, 12].includes(duration)) {
        setFormError(`مدة نظام ${plan.system_name} يجب أن تكون 6 أو 12 شهرًا.`);
        return;
      }
      if (!endDate || endDate <= plan.start_date) {
        setFormError(`تاريخ اشتراك نظام ${plan.system_name} غير صحيح.`);
        return;
      }

      const overlaps = subscriptions.some((existing) =>
        existing.customer_id === formData.customer_id &&
        existing.system_name === plan.system_name &&
        existing.start_date <= endDate &&
        existing.end_date >= plan.start_date
      );
      if (overlaps) {
        setFormError(
          `لا يمكن إضافة ${plan.system_name} خلال فترة اشتراك سابق. اختاري بداية بعد ${formatDate(subscriptions
            .filter((item) => item.customer_id === formData.customer_id && item.system_name === plan.system_name && item.end_date >= plan.start_date)
            .map((item) => item.end_date)
            .sort()
            .at(-1))}.`
        );
        return;
      }

      subscriptionRows.push({
        customer_id: formData.customer_id,
        system_name: plan.system_name,
        price: originalPrice,
        discount_amount: discountAmount,
        final_price: originalPrice - discountAmount,
        duration_months: duration,
        start_date: plan.start_date,
        end_date: endDate,
        status: formData.status,
        payment_status: formData.payment_status,
        notes: formData.notes.trim() || null,
      });
    }

    setSaving(true);

    try {
      const { error: insertError } = await supabase
        .from('subscriptions')
        .insert(subscriptionRows);

      if (insertError) {
        console.error('Subscription insert error:', insertError);
        setFormError(
          insertError.code === '23P01'
            ? 'لا يمكن إضافة اشتراك متداخل مع فترة سابقة لنفس النظام.'
            : `تعذرت إضافة الاشتراك: ${insertError.message}`
        );
        return;
      }

// تسجيل النشاط بعد نجاح الإضافة
await logActivity({
  action: 'create',
  entityType: 'subscription',
  description: `تم إنشاء اشتراك للعميل في الأنظمة: ${subscriptionRows.map((row) => row.system_name).join('، ')}`,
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

  const saveSubscriptionStatus = async (event) => {
    event.preventDefault();
    if (!selectedSubscription) return;
    setSaving(true);
    setFormError('');
    try {
      const { error: updateError } = await supabase
        .from('subscriptions')
        .update(subscriptionStatusForm)
        .eq('id', selectedSubscription.id);
      if (updateError) throw updateError;

      const updated = { ...selectedSubscription, ...subscriptionStatusForm };
      setSelectedSubscription(updated);
      setEditingSelectedSubscription(false);
      await logActivity({
        action: 'update',
        entityType: 'subscription',
        entityId: selectedSubscription.id,
        description: `تم تحديث حالة اشتراك ${selectedSubscription.system_name}`,
      });
      await fetchData();
    } catch (updateError) {
      setFormError(updateError.message || 'تعذر تحديث حالة الاشتراك.');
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
                        onClick={() => {
                          setSelectedSubscription(item);
                          setEditingSelectedSubscription(false);
                          setFormError('');
                          setSubscriptionStatusForm({
                            status: item.status || 'pending',
                            payment_status: item.payment_status || 'pending',
                          });
                        }}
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
                  <label htmlFor="subscription-system-picker">الأنظمة المطلوبة *</label>
                  <div className={styles.planSelector}>
                    <select
                      id="subscription-system-picker"
                      value={systemToAdd}
                      onChange={(event) => setSystemToAdd(event.target.value)}
                    >
                      <option value="">اختاري نظامًا لإضافته</option>
                      {Object.entries(SYSTEM_PRICES).map(([system, price]) => (
                        <option key={system} value={system}>
                          {system} — {formatPrice(price)}
                        </option>
                      ))}
                    </select>
                    <button type="button" className={styles.addPlanButton} onClick={addSystemToSubscription}>
                      + إضافة النظام
                    </button>
                  </div>
                  <small className={styles.helperText}>
                    يمكنك إضافة أكثر من نظام، وتحديد مدة وخصم مستقلين لكل نظام.
                  </small>
                </div>

                <div className={styles.plansList}>
                  {formData.plans.map((plan) => {
                    const price = Number(SYSTEM_PRICES[plan.system_name] || 0);
                    const discountAmount = Number(plan.discount_amount || 0);
                    const planEndDate = calculateSubscriptionEndDate(plan.start_date, plan.duration_months);
                    return (
                      <section className={styles.planCard} key={plan.system_name}>
                        <div className={styles.planHeader}>
                          <div>
                            <h4>{plan.system_name}</h4>
                            <span>السعر الأساسي: {formatPrice(price)}</span>
                          </div>
                          <button
                            type="button"
                            className={styles.removePlanButton}
                            onClick={() => setFormData((previous) => ({
                              ...previous,
                              plans: previous.plans.filter((item) => item.system_name !== plan.system_name),
                            }))}
                            aria-label={`حذف ${plan.system_name} من الاشتراك`}
                          >
                            إزالة
                          </button>
                        </div>

                        <div className={styles.planFields}>
                          <label className={styles.formGroup}>
                            المدة
                            <select
                              value={plan.duration_months}
                              onChange={(event) => updatePlan(plan.system_name, 'duration_months', event.target.value)}
                            >
                              <option value="6">6 أشهر</option>
                              <option value="12">12 شهرًا</option>
                            </select>
                          </label>
                          <label className={styles.formGroup}>
                            الخصم (ر.س)
                            <input
                              type="number"
                              min="0"
                              max={price}
                              step="0.01"
                              value={plan.discount_amount}
                              onChange={(event) => updatePlan(plan.system_name, 'discount_amount', event.target.value)}
                            />
                          </label>
                          <label className={styles.formGroup}>
                            تاريخ البداية
                            <input
                              type="date"
                              value={plan.start_date}
                              min={suggestedStartDate(formData.customer_id, plan.system_name)}
                              onChange={(event) => updatePlan(plan.system_name, 'start_date', event.target.value)}
                            />
                          </label>
                          <label className={styles.formGroup}>
                            تاريخ الانتهاء
                            <input type="date" value={planEndDate} readOnly />
                          </label>
                        </div>

                        <div className={styles.planTotal}>
                          السعر بعد الخصم: <strong>{formatPrice(Math.max(0, price - discountAmount))}</strong>
                        </div>
                      </section>
                    );
                  })}
                </div>

                {formData.plans.length > 0 && (
                  <div className={styles.overallTotal}>
                    إجمالي الاشتراكات: <strong>{formatPrice(formTotal)}</strong>
                  </div>
                )}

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
                    formData.plans.length === 0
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

              {editingSelectedSubscription && (
                <form className={styles.statusEditForm} onSubmit={saveSubscriptionStatus}>
                  <label className={styles.formGroup}>
                    حالة الاشتراك
                    <select
                      value={subscriptionStatusForm.status}
                      onChange={(event) => setSubscriptionStatusForm((previous) => ({
                        ...previous,
                        status: event.target.value,
                      }))}
                    >
                      {Object.entries(STATUS_LABELS).map(([value, label]) => (
                        <option value={value} key={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                  <label className={styles.formGroup}>
                    حالة الدفع
                    <select
                      value={subscriptionStatusForm.payment_status}
                      onChange={(event) => setSubscriptionStatusForm((previous) => ({
                        ...previous,
                        payment_status: event.target.value,
                      }))}
                    >
                      {Object.entries(PAYMENT_LABELS).map(([value, label]) => (
                        <option value={value} key={value}>{label}</option>
                      ))}
                    </select>
                  </label>
                  {formError && <div className={styles.formError}>{formError}</div>}
                  <div className={styles.statusEditActions}>
                    <button type="button" className={styles.cancelButton} onClick={() => setEditingSelectedSubscription(false)}>
                      إلغاء
                    </button>
                    <button type="submit" className={styles.saveButton} disabled={saving}>
                      {saving ? 'جارٍ الحفظ...' : 'حفظ الحالة'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className={styles.modalFooter}>
              {!editingSelectedSubscription && (
                ['pending', 'expired'].includes(selectedSubscription.status) ||
                (selectedSubscription.status === 'active' && selectedSubscription.payment_status !== 'paid') ||
                Boolean(selectedSubscription.end_date && selectedSubscription.end_date < toDateInputValue(new Date()))
              ) && (
                <button
                  className={styles.saveButton}
                  onClick={() => {
                    setSubscriptionStatusForm({
                      status: selectedSubscription.status,
                      payment_status: selectedSubscription.payment_status || 'pending',
                    });
                    setEditingSelectedSubscription(true);
                  }}
                  type="button"
                >
                  تحرير الحالة والدفع
                </button>
              )}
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
