import { Navigate, Route, Routes } from "react-router-dom";
import ProtectedRoute from "./components/ProtectedRoute";
import AppLayout from "./layouts/AppLayout";
import AdminLayout from "./layouts/AdminLayout";
import Landing from "./pages/Landing";
import Login from "./pages/auth/Login";
import Signup from "./pages/auth/Signup";
import NotFound from "./pages/NotFound";
import Dashboard from "./pages/Dashboard";
import Notifications from "./pages/Notifications";
import BrowseItems from "./pages/items/BrowseItems";
import ItemDetails from "./pages/items/ItemDetails";
import ReportItem from "./pages/items/ReportItem";
import ClaimItem from "./pages/items/ClaimItem";
import MyReports from "./pages/items/MyReports";
import MyClaims from "./pages/items/MyClaims";
import AdminDashboard from "./pages/admin/AdminDashboard";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminItems from "./pages/admin/AdminItems";
import AdminClaims from "./pages/admin/AdminClaims";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/signup" element={<Signup />} />

      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/app/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="items/lost" element={<BrowseItems type="lost" />} />
        <Route path="items/found" element={<BrowseItems type="found" />} />
        <Route path="items/found/:id/claim" element={<ClaimItem />} />
        <Route path="items/:type/:id" element={<ItemDetails />} />
        <Route path="items/:type/:id/edit" element={<ReportItem />} />
        <Route path="report/lost" element={<ReportItem type="lost" />} />
        <Route path="report/found" element={<ReportItem type="found" />} />
        <Route path="my-reports" element={<MyReports />} />
        <Route path="my-claims" element={<MyClaims />} />
        <Route path="notifications" element={<Notifications />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute adminOnly>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="users" element={<AdminUsers />} />
        <Route path="items" element={<AdminItems />} />
        <Route path="claims" element={<AdminClaims />} />
        <Route path="notifications" element={<Notifications />} />
      </Route>

      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
