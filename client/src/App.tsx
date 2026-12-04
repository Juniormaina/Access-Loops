import { Route, Routes } from "react-router-dom";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import BeneficiaryDashboard from "./pages/beneficiary/BeneficiaryDashboard";
import DeviceDirectoryPage from "./pages/beneficiary/DeviceDirectoryPage";
import DeviceDetailsPage from "./pages/beneficiary/DeviceDetailsPage";
import "./App.css";

function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/beneficiary/dashboard" element={<BeneficiaryDashboard />} />
      <Route path="/devices" element={<DeviceDirectoryPage />} />
      <Route path="/devices/:id" element={<DeviceDetailsPage />} />
      <Route path="*" element={<LandingPage />} />
    </Routes>
  );
}

export default App;
