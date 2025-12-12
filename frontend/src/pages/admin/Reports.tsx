import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, FileDown, Eye, Loader2 } from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface Report {
  report_id: string;
  candidate_id: string;
  candidate_name: string;
  candidate_email: string;
  test_id: string;
  test_name: string;
  total_score: number;
  total_max: number;
  percentage: number;
  duration_seconds: number | null;
  status: string;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
}

export default function Reports() {
  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetchReports();
  }, []);

  const fetchReports = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/api/reports`);
      const data = await response.json();
      
      if (data.success) {
        setReports(data.data || []);
      } else {
        setError(data.error || "Failed to load reports");
      }
    } catch (err) {
      console.error("Error fetching reports:", err);
      setError("Failed to connect to server");
    } finally {
      setLoading(false);
    }
  };

  const filteredReports = reports.filter((r) => {
    return (
      r.candidate_name?.toLowerCase().includes(search.toLowerCase()) ||
      r.candidate_email?.toLowerCase().includes(search.toLowerCase()) ||
      r.test_name?.toLowerCase().includes(search.toLowerCase())
    );
  });

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-success";
    if (score >= 60) return "text-warning";
    return "text-destructive";
  };

  const handleDownload = async (reportId: string) => {
    try {
      const response = await fetch(`${API_BASE}/api/reports/${reportId}/download?format=pdf`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `report_${reportId}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Error downloading report:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <span className="ml-2 text-muted-foreground">Loading reports...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <p className="text-destructive">{error}</p>
        <Button onClick={fetchReports} className="mt-4">
          Try Again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Reports</h1>
        <p className="text-muted-foreground mt-1">
          View detailed reports for completed assessments
        </p>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by candidate name or email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {/* Reports Table */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Completed Assessments ({filteredReports.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {filteredReports.length > 0 ? (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidate</TableHead>
                  <TableHead>Test</TableHead>
                  <TableHead>Completed</TableHead>
                  <TableHead>Score</TableHead>
                  <TableHead className="w-40">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReports.map((r) => (
                  <TableRow key={r.report_id}>
                    <TableCell>
                      <div>
                        <p className="font-medium">{r.candidate_name}</p>
                        <p className="text-sm text-muted-foreground">{r.candidate_email}</p>
                      </div>
                    </TableCell>
                    <TableCell>{r.test_name}</TableCell>
                    <TableCell className="text-sm">
                      {r.completed_at
                        ? new Date(r.completed_at).toLocaleString()
                        : r.created_at
                        ? new Date(r.created_at).toLocaleString()
                        : "-"}
                    </TableCell>
                    <TableCell>
                      <span className={`text-xl font-bold ${getScoreColor(r.percentage || 0)}`}>
                        {Math.round(r.percentage)}%
                      </span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Button asChild variant="outline" size="sm">
                          <Link to={`/reports/${r.report_id}`}>
                            <Eye className="mr-2 h-4 w-4" />
                            View
                          </Link>
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="icon"
                          onClick={() => handleDownload(r.report_id)}
                          title="Download PDF"
                        >
                          <FileDown className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              <p>No completed assessments found</p>
              {search && (
                <p className="text-sm mt-1">Try adjusting your search</p>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
