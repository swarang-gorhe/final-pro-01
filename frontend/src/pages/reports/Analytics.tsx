import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { useToast } from "@/components/ui/use-toast";

/**
 * Reports & Analytics Dashboard
 * Portal 3: Reports & Analytics (Port 3001)
 * View overall performance metrics and insights
 */
export default function ReportsAnalytics() {
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);

  // Mock data for demonstration
  const performanceData = [
    { name: 'Test 1', avgScore: 75, candidates: 12 },
    { name: 'Test 2', avgScore: 82, candidates: 15 },
    { name: 'Test 3', avgScore: 68, candidates: 10 },
    { name: 'Test 4', avgScore: 78, candidates: 14 },
  ];

  const scoreDistribution = [
    { name: 'Excellent (90-100)', value: 25 },
    { name: 'Good (80-89)', value: 35 },
    { name: 'Average (70-79)', value: 28 },
    { name: 'Below Average (60-69)', value: 12 },
  ];

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'];

  const dailyMetrics = [
    { date: '2024-12-04', tests: 8, completions: 6 },
    { date: '2024-12-05', tests: 12, completions: 10 },
    { date: '2024-12-06', tests: 15, completions: 13 },
    { date: '2024-12-07', tests: 10, completions: 9 },
    { date: '2024-12-08', tests: 18, completions: 17 },
    { date: '2024-12-09', tests: 14, completions: 12 },
    { date: '2024-12-10', tests: 20, completions: 19 },
  ];

  const stats = [
    {
      title: "Total Tests",
      value: "4",
      change: "+2 this week",
      color: "bg-blue-500"
    },
    {
      title: "Total Candidates",
      value: "51",
      change: "+8 this week",
      color: "bg-purple-500"
    },
    {
      title: "Completion Rate",
      value: "92%",
      change: "+5% this week",
      color: "bg-green-500"
    },
    {
      title: "Avg Score",
      value: "76%",
      change: "+3% this week",
      color: "bg-yellow-500"
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Reports & Analytics</h1>
        <p className="text-gray-500">Overall performance metrics and insights</p>
      </div>

      {/* Key Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, idx) => (
          <Card key={idx}>
            <CardContent className="pt-6">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className={`w-3 h-3 rounded-full ${stat.color}`}></span>
                  <span className="text-xs text-green-600">{stat.change}</span>
                </div>
                <div className="space-y-1">
                  <p className="text-sm text-gray-500">{stat.title}</p>
                  <p className="text-2xl font-bold">{stat.value}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Performance by Test */}
        <Card>
          <CardHeader>
            <CardTitle>Average Score by Test</CardTitle>
            <CardDescription>Performance metrics across all tests</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={performanceData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="avgScore" fill="#3b82f6" name="Avg Score %" />
                <Bar dataKey="candidates" fill="#10b981" name="Candidates" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Score Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Score Distribution</CardTitle>
            <CardDescription>Candidate score ranges</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={scoreDistribution}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, value }) => `${name} (${value})`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {scoreDistribution.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2 */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Activity</CardTitle>
          <CardDescription>Tests launched vs completed over time</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={dailyMetrics}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="tests" stroke="#3b82f6" name="Tests Launched" />
              <Line type="monotone" dataKey="completions" stroke="#10b981" name="Tests Completed" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Export Section */}
      <Card className="bg-blue-50">
        <CardHeader>
          <CardTitle>Export Options</CardTitle>
          <CardDescription>Download detailed reports and analytics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-3">
            <button className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
              Export as PDF
            </button>
            <button className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700">
              Export as Excel
            </button>
            <button className="px-4 py-2 bg-purple-600 text-white rounded hover:bg-purple-700">
              Email Report
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
