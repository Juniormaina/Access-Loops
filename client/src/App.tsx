import { Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import { AuthProvider } from "./context/AuthContext";
import LandingPage from "./pages/LandingPage";
import NotFoundPage from "./pages/NotFoundPage";
import AdminLayout from "./components/AdminLayout";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import TermsPage from "./pages/legal/TermsPage";
import PrivacyPage from "./pages/legal/PrivacyPage";
import BeneficiaryDashboard from "./pages/beneficiary/BeneficiaryDashboard";
import DeviceDetailsPage from "./pages/beneficiary/DeviceDetailsPage";
import DeviceDirectoryPage from "./pages/beneficiary/DeviceDirectoryPage";
import MyProfilePage from "./pages/beneficiary/MyProfilePage";
import MyRequestsPage from "./pages/beneficiary/MyRequestsPage";
import OrgDashboardPage from "./pages/org/OrgDashboardPage";
import OrgInventoryPage from "./pages/org/OrgInventoryPage";
import OrgDeviceDetailsPage from "./pages/org/OrgDeviceDetailsPage";
import OrgRequestsPage from "./pages/org/OrgRequestsPage";
import OrgLoansPage from "./pages/org/OrgLoansPage";
import OrgMembersPage from "./pages/org/OrgMembersPage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminAuditLogsPage from "./pages/admin/AdminAuditLogsPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminOrganisationsPage from "./pages/admin/AdminOrganisationsPage";
import "./App.css";

const orgRoles = ["ORG_ADMIN", "ORG_STAFF"];
const orgAdminRoles = ["ORG_ADMIN"];
const adminRoles = ["ADMIN"];

function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route
          path="/beneficiary/dashboard"
          element={
            <ProtectedRoute>
              <BeneficiaryDashboard />
            </ProtectedRoute>
          }
        />
        <Route
          path="/devices"
          element={
            <ProtectedRoute>
              <DeviceDirectoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/devices/:id"
          element={
            <ProtectedRoute>
              <DeviceDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/beneficiary/requests"
          element={
            <ProtectedRoute>
              <MyRequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/beneficiary/profile"
          element={
            <ProtectedRoute>
              <MyProfilePage />
            </ProtectedRoute>
          }
        />
        {/* Organisation staff / admin workspace */}
        <Route
          path="/org/dashboard"
          element={
            <ProtectedRoute roles={orgRoles}>
              <OrgDashboardPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/inventory"
          element={
            <ProtectedRoute roles={orgRoles}>
              <OrgInventoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/devices/:id"
          element={
            <ProtectedRoute roles={orgRoles}>
              <OrgDeviceDetailsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/requests"
          element={
            <ProtectedRoute roles={orgRoles}>
              <OrgRequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/loans"
          element={
            <ProtectedRoute roles={orgRoles}>
              <OrgLoansPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/org/members"
          element={
            <ProtectedRoute roles={orgAdminRoles}>
              <OrgMembersPage />
            </ProtectedRoute>
          }
        />
        {/* Platform ADMIN workspace */}
        <Route
          path="/admin/dashboard"
          element={
            <ProtectedRoute platformRoles={adminRoles}>
              <AdminLayout>
                <AdminDashboardPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit-logs"
          element={
            <ProtectedRoute platformRoles={adminRoles}>
              <AdminLayout>
                <AdminAuditLogsPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/users"
          element={
            <ProtectedRoute platformRoles={adminRoles}>
              <AdminLayout>
                <AdminUsersPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/organisations"
          element={
            <ProtectedRoute platformRoles={adminRoles}>
              <AdminLayout>
                <AdminOrganisationsPage />
              </AdminLayout>
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AuthProvider>
  );
}

export default App;
