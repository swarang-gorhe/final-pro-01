import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Portal Selector Page
 * Landing page to choose which portal to access
 */
export default function PortalSelector() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="max-w-4xl w-full">
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-gray-900 mb-4">Talentshire</h1>
          <p className="text-xl text-gray-600">Talent Assessment Platform</p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Portal 1: Admin & Test Setting */}
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="text-2xl">👨‍💼</span>
                Admin Portal
              </CardTitle>
              <CardDescription>Port 3000</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Create and manage tests, assign candidates, and generate secure tokens.
                </p>
                <ul className="text-sm space-y-2">
                  <li>✓ Create & Edit Tests</li>
                  <li>✓ Manage Questions</li>
                  <li>✓ Generate Tokens</li>
                  <li>✓ View Reports</li>
                </ul>
                <Button 
                  onClick={() => navigate("/admin/dashboard")}
                  className="w-full"
                >
                  Access Admin Portal
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Portal 2: Candidate Exam */}
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="text-2xl">👨‍🎓</span>
                Candidate Portal
              </CardTitle>
              <CardDescription>Port 8080</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Take exams using your token. Solve MCQs and coding questions.
                </p>
                <ul className="text-sm space-y-2">
                  <li>✓ Token-Based Login</li>
                  <li>✓ Take Exams</li>
                  <li>✓ Code Challenges</li>
                  <li>✓ View Results</li>
                </ul>
                <Button 
                  onClick={() => navigate("/candidate/token-login")}
                  className="w-full"
                >
                  Access Candidate Portal
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Portal 3: Reports & Analytics */}
          <Card className="cursor-pointer hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="text-2xl">📊</span>
                Reports Portal
              </CardTitle>
              <CardDescription>Port 3001</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  View analytics, performance insights, and export detailed reports.
                </p>
                <ul className="text-sm space-y-2">
                  <li>✓ Analytics Dashboard</li>
                  <li>✓ Performance Insights</li>
                  <li>✓ Export Reports</li>
                  <li>✓ Score Distribution</li>
                </ul>
                <Button 
                  onClick={() => navigate("/reports/analytics")}
                  className="w-full"
                >
                  Access Reports Portal
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="mt-12 text-center text-sm text-gray-600">
          <p>
            <strong>Note:</strong> Use the portal selector above to access different parts of the platform.
            Each portal has its own set of features and permissions.
          </p>
        </div>
      </div>
    </div>
  );
}
