/**
 * Portal-Based Application Structure
 * Supports 3 separate portals with different roles and features
 */

import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect } from "react";

// Layouts
import { AdminLayout } from "@/components/layout/AdminLayout";
import { CandidateLayout } from "@/components/layout/CandidateLayout";
import { ReportsLayout } from "@/components/layout/ReportsLayout";

// Portal Selectors
import PortalSelector from "@/pages/portals/PortalSelector";

// Portal 1: Admin & Test Setting
import AdminDashboard from "@/pages/admin/Dashboard";
import TestLibrary from "@/pages/admin/TestLibrary";
import TestCreate from "@/pages/admin/TestCreate";
import TestDetails from "@/pages/admin/TestDetails";
import Assignments from "@/pages/admin/Assignments";
import AdminSettings from "@/pages/admin/Settings";
import TokenManagement from "@/pages/admin/TokenManagement";

// Portal 2: Candidate Exam
import CandidateTests from "@/pages/candidate/CandidateTests";
import CandidateLogin from "@/pages/candidate/CandidateLogin";
import TestTaking from "@/pages/candidate/TestTaking";
import TestSubmitted from "@/pages/candidate/TestSubmitted";
import CandidateReport from "@/pages/candidate/CandidateReport";

// Portal 3: Reports & Analytics
import ReportsAnalytics from "@/pages/reports/Analytics";
import ReportDetails from "@/pages/admin/ReportDetails";
import ReportExport from "@/pages/reports/ReportExport";

// Auth
import AdminLogin from "@/pages/auth/AdminLogin";
import NotFound from "@/pages/NotFound";

const queryClient = new QueryClient();

/**
 * Portal Detector Component
 * Determines which portal is being accessed based on port/path
 */
function PortalDetector({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const port = window.location.port;
    const hostname = window.location.hostname;
    
    // Log portal detection for debugging
    console.log(`Portal Access - Host: ${hostname}, Port: ${port}`);
  }, []);
  
  return <>{children}</>;
}

/**
 * Main Application Routes
 * All 3 portals share the same React app but use different routes and layouts
 */
export function PortalizedApp() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <PortalDetector>
          <BrowserRouter>
            <Routes>
              {/* =================================================================
                  PORTAL SELECTOR (Entry point to choose which portal)
                  ================================================================= */}
              <Route path="/" element={<PortalSelector />} />

              {/* =================================================================
                  PORTAL 1: ADMIN & TEST SETTING (Port 3000)
                  Features: Create tests, manage questions, assign candidates, generate tokens
                  ================================================================= */}
              <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="/admin/login" element={<AdminLogin />} />
              
              <Route element={<AdminLayout />}>
                <Route path="/admin/dashboard" element={<AdminDashboard />} />
                <Route path="/admin/tests" element={<TestLibrary />} />
                <Route path="/admin/tests/create" element={<TestCreate />} />
                <Route path="/admin/tests/:testId" element={<TestDetails />} />
                <Route path="/admin/assignments" element={<Assignments />} />
                <Route path="/admin/tokens" element={<TokenManagement />} />
                <Route path="/admin/reports" element={<ReportsAnalytics />} />
                <Route path="/admin/reports/:reportId" element={<ReportDetails />} />
                <Route path="/admin/settings" element={<AdminSettings />} />
              </Route>

              {/* =================================================================
                  PORTAL 2: CANDIDATE EXAM (Port 8080)
                  Features: Take tests using generated tokens, view results, attempt coding questions
                  ================================================================= */}
              <Route path="/candidate" element={<Navigate to="/candidate/tests" replace />} />
              <Route path="/candidate/token-login" element={<CandidateLogin />} />
              
              <Route element={<CandidateLayout />}>
                <Route path="/candidate/tests" element={<CandidateTests />} />
                <Route path="/candidate/test/:assignmentId" element={<TestTaking />} />
                <Route path="/candidate/test/:assignmentId/submitted" element={<TestSubmitted />} />
                <Route path="/candidate/report/:assignmentId" element={<CandidateReport />} />
              </Route>

              {/* =================================================================
                  PORTAL 3: REPORTS & ANALYTICS (Port 3001)
                  Features: View analytics, performance insights, export reports
                  ================================================================= */}
              <Route path="/reports" element={<Navigate to="/reports/analytics" replace />} />
              
              <Route element={<ReportsLayout />}>
                <Route path="/reports/analytics" element={<ReportsAnalytics />} />
                <Route path="/reports/:reportId" element={<ReportDetails />} />
                <Route path="/reports/:reportId/export" element={<ReportExport />} />
              </Route>

              {/* =================================================================
                  ERROR HANDLING
                  ================================================================= */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </BrowserRouter>
        </PortalDetector>
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default PortalizedApp;

