import { useEffect, useState } from 'react';
import { FaSearch, FaTicketAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import styles from './EmployeeAllTickets.module.css';

function EmployeeAllTickets() {
  const [tickets, setTickets] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const employeeId = localStorage.getItem('employeeId');

  useEffect(() => {
    const loadTickets = () => {
      const savedTickets = JSON.parse(
        localStorage.getItem('tickets') || '[]'
      );

      setTickets(savedTickets);
    };

    loadTickets();

    window.addEventListener('storage', loadTickets);
    window.addEventListener('ticketsUpdated', loadTickets);

    return () => {
      window.removeEventListener('storage', loadTickets);
      window.removeEventListener('ticketsUpdated', loadTickets);
    };
  }, []);

  // التذاكر التي انتهى الموظف من معالجتها
  const employeeTickets = tickets.filter(
    (ticket) =>
      String(ticket.handledByEmployeeId) === String(employeeId) &&
      ['resolved', 'closed'].includes(ticket.status)
  );

  const filteredTickets = employeeTickets.filter((ticket) => {
    const matchesSearch =
      String(ticket.id).includes(search) ||
      ticket.title?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const statusLabels = {
    resolved: 'تمت المعالجة',
    closed: 'مغلقة',
  };

  const priorityLabels = {
    high: 'عالية',
    medium: 'متوسطة',
    low: 'منخفضة',
  };

  return (
    <main className={styles.page} dir="rtl">
      <div className={styles.header}>
        <div>
          <h1>جميع التذاكر</h1>
          <p>سجل التذاكر التي تمت معالجتها من قبلك.</p>
        </div>

        <span className={styles.count}>
          {employeeTickets.length} تذكرة
        </span>
      </div>

      <section className={styles.card}>
        <div className={styles.filters}>
          <div className={styles.searchBox}>
            <FaSearch />

            <input
              type="text"
              placeholder="ابحث برقم التذكرة أو عنوان المشكلة"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">جميع الحالات</option>
            <option value="resolved">تمت المعالجة</option>
            <option value="closed">مغلقة</option>
          </select>
        </div>

        {filteredTickets.length > 0 ? (
          <div className={styles.tableWrapper}>
            <table>
              <thead>
                <tr>
                  <th>رقم التذكرة</th>
                  <th>عنوان المشكلة</th>
                  <th>النظام</th>
                  <th>الأولوية</th>
                  <th>الحالة</th>
                  <th>تاريخ التحديث</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>#{ticket.id}</td>
                    <td>{ticket.title}</td>
                    <td>{ticket.system || 'غير محدد'}</td>

                    <td>
                      {priorityLabels[ticket.priority] || 'غير محددة'}
                    </td>

                    <td>
                      <span
                        className={`${styles.status} ${
                          ticket.status === 'closed'
                            ? styles.closed
                            : styles.resolved
                        }`}
                      >
                        {statusLabels[ticket.status]}
                      </span>
                    </td>

                    <td>
                      {ticket.updatedAt
                        ? new Date(ticket.updatedAt).toLocaleDateString('ar-SA')
                        : ticket.date || 'غير محدد'}
                    </td>

                    <td>
                      <Link
                        to={`/employee/tickets/${ticket.id}`}
                        className={styles.detailsButton}
                      >
                        عرض التفاصيل
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className={styles.empty}>
            <FaTicketAlt />

            <h3>
              {employeeTickets.length === 0
                ? 'لا توجد تذاكر في السجل'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {employeeTickets.length === 0
                ? 'ستظهر هنا التذاكر التي تنتهي من معالجتها.'
                : 'جرّب تغيير كلمات البحث أو حالة التذكرة.'}
            </p>
          </div>
        )}
      </section>
    </main>
  );
}

export default EmployeeAllTickets;