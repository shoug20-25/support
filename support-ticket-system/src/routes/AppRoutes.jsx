import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

import Login from '../pages/Login';
import Dashboard from '../pages/Dashboard';
import CreateTicket from '../pages/CreateTicket';
import PreviousTickets from '../pages/PreviousTickets';
import TicketDetails from '../pages/TicketDetails';
import Profile from '../pages/Profile';
import Subscriptions from '../pages/Subscriptions';

import DashboardLayout from '../layout/DashboardLayout';
import ScrollToTop from '../components/ScrollToTop';
import ProtectedRoute from '../components/ProtectedRoute';

import EmployeeDashboard from '../employee/EmployeeDashboard';
import EmployeeLayout from '../employee/EmployeeLayout';
import EmployeeAssignedTickets from '../employee/EmployeeAssignedTickets';
import EmployeeAllTickets from '../employee/EmployeeAllTickets';
import EmployeeTicketDetails from '../employee/EmployeeTicketDetails';

import EmployeePerformance from '../employee/EmployeePerformance';
import EmployeeReviews from '../employee/EmployeeReviews';

import AdminDashboard from '../admin/AdminDashboard';

function AppRoutes() {
  return (
    <BrowserRouter>
      <ScrollToTop />

      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />

        {/* واجهة العميل */}
        <Route element={<ProtectedRoute allowedRoles={['customer']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/tickets/create" element={<CreateTicket />} />
            <Route path="/tickets" element={<PreviousTickets />} />
            <Route path="/tickets/:id" element={<TicketDetails />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/subscriptions" element={<Subscriptions />} />
          </Route>
        </Route>

        {/* واجهة الموظف */}
        <Route element={<ProtectedRoute allowedRoles={['employee']} />}>
          <Route element={<EmployeeLayout />}>
            <Route
              path="/employee/dashboard"
              element={<EmployeeDashboard />}
            />

            <Route
              path="/employee/tickets"
              element={<EmployeeAssignedTickets />}
            />

            <Route
              path="/employee/all-tickets"
              element={<EmployeeAllTickets />}
            />

            <Route
              path="/employee/tickets/:id"
              element={<EmployeeTicketDetails />}
            />

            <Route
              path="/employee/performance"
              element={<EmployeePerformance />}
            />

            <Route
              path="/employee/reviews"
              element={<EmployeeReviews />}
            />
          </Route>
        </Route>

        {/* واجهة المدير */}
        <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
          <Route
            path="/admin/dashboard"
            element={<AdminDashboard />}
          />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRoutes;
