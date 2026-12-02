import { useEffect, useState } from 'react';
import { FaSearch, FaTicketAlt } from 'react-icons/fa';
import { Link } from 'react-router-dom';
import styles from './EmployeeAssignedTickets.module.css';

function EmployeeAssignedTickets() {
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

  // التذاكر المسندة للموظف والتي لم تتم معالجتها بعد
  const assignedTickets = tickets.filter(
    (ticket) =>
      String(ticket.assignedEmployeeId) === String(employeeId) &&
      ['new', 'inProgress'].includes(ticket.status)
  );

  // البحث والتصفية
  const filteredTickets = assignedTickets.filter((ticket) => {
    const matchesSearch =
      String(ticket.id).includes(search) ||
      ticket.title?.toLowerCase().includes(search.toLowerCase());

    const matchesStatus =
      statusFilter === 'all' || ticket.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  const statusLabels = {
    new: 'جديدة',
    inProgress: 'قيد المعالجة',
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
          <h1>التذاكر المسندة</h1>
          <p>التذاكر التي تم إسنادها إليك وتحتاج إلى معالجة.</p>
        </div>

        <span className={styles.count}>
          {assignedTickets.length} تذكرة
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
            <option value="new">جديدة</option>
            <option value="inProgress">قيد المعالجة</option>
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
                  <th>التاريخ</th>
                  <th>الإجراء</th>
                </tr>
              </thead>

              <tbody>
                {filteredTickets.map((ticket) => (
                  <tr key={ticket.id}>
                    <td>#{ticket.id}</td>
                    <td>{ticket.title}</td>
                    <td>{ticket.system}</td>

                    <td>
                      {priorityLabels[ticket.priority] || 'غير محددة'}
                    </td>

                    <td>
                      {statusLabels[ticket.status] || 'غير محددة'}
                    </td>

                    <td>{ticket.date}</td>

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
              {assignedTickets.length === 0
                ? 'لا توجد تذاكر تحتاج إلى معالجة'
                : 'لا توجد نتائج مطابقة'}
            </h3>

            <p>
              {assignedTickets.length === 0
                ? 'ستظهر هنا التذاكر الجديدة والتذاكر قيد المعالجة.'
                : 'جرّب تغيير كلمات البحث أو حالة التذكرة.'}
            </p>
          </div>
        )}

      </section>
    </main>
  );
}

export default EmployeeAssignedTickets;