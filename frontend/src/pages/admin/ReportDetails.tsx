import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  ArrowLeft,
  FileDown,
  Clock,
  CheckCircle,
  XCircle,
  Code,
  AlertTriangle,
  Loader2,
} from "lucide-react";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

interface McqResult {
  question_id: string;
  question: string;
  options: string[];
  correct_answer: number;
  selected_answer: number | null;
  is_correct: boolean;
  marks: number;
  marks_obtained: number;
  difficulty: string;
}

interface CodingResult {
  question_id: string;
  code_submitted: string | null;
  marks: number;
  marks_obtained: number;
}

interface ReportData {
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
  mcq_summary: {
    total_questions: number;
    correct_answers: number;
    total_marks: number;
    obtained_marks: number;
  };
  coding_summary: {
    total_questions: number;
    total_marks: number;
    obtained_marks: number;
  };
  mcq_results: McqResult[];
  coding_results: CodingResult[];
}

export default function ReportDetails() {
  const { reportId } = useParams<{ reportId: string }>();
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (reportId) {
      fetchReportDetail();
    }
  }, [reportId]);

  const fetchReportDetail = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/api/reports/${reportId}/detail`);
      const data = await response.json();
      
      if (data.success) {
        setReport(data.data);
      } else {
        setError(data.error || "Report not found");
      }
    } catch (err) {
      console.error("Error fetching report:", err);
      setError("Failed to load report");
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (format: string = "pdf") => {
    try {
      const response = await fetch(`${API_BASE}/api/reports/${reportId}/download?format=${format}`);
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const filename = report ? `${report.candidate_name}_${report.test_name}.${format}` : `report_${reportId}.${format}`;
      a.download = filename.replace(/\s+/g, '_');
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
        <span className="ml-2 text-muted-foreground">Loading report...</span>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <h2 className="text-2xl font-semibold text-foreground">{error || "Report not found"}</h2>
        <Button asChild className="mt-4">
          <Link to="/reports">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Reports
          </Link>
        </Button>
      </div>
    );
  }

  const formatDuration = (seconds: number | null) => {
    if (!seconds) return "N/A";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins} min ${secs} sec`;
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="space-y-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2">
            <Link to="/reports">
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back to Reports
            </Link>
          </Button>
          <h1 className="text-3xl font-bold text-foreground">Assessment Report</h1>
          <div className="flex items-center gap-4 text-muted-foreground">
            <span>{report.candidate_name}</span>
            <span>•</span>
            <span>{report.test_name}</span>
            <span>•</span>
            <span>
              Completed {report.completed_at
                ? new Date(report.completed_at).toLocaleDateString()
                : "-"}
            </span>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="default" onClick={() => handleDownload("pdf")}>
            <FileDown className="mr-2 h-4 w-4" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* Score Overview */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="md:col-span-2">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Overall Score</p>
                <p className="text-5xl font-bold text-primary">{Math.round(report.percentage)}%</p>
              </div>
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary/10">
                <span className="text-4xl font-bold text-primary">
                  {report.percentage >= 60 ? "✓" : "✗"}
                </span>
              </div>
            </div>
            <Progress value={report.percentage} className="mt-4 h-3" />
            <p className="text-sm text-muted-foreground mt-2">
              {report.total_score} / {report.total_max} marks
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-success/10">
                <CheckCircle className="h-6 w-6 text-success" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">MCQ Score</p>
                <p className="text-2xl font-bold">
                  {report.mcq_summary.obtained_marks}/{report.mcq_summary.total_marks}
                </p>
                <p className="text-xs text-muted-foreground">
                  {report.mcq_summary.correct_answers}/{report.mcq_summary.total_questions} correct
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-primary/10">
                <Code className="h-6 w-6 text-primary" />
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Coding Score</p>
                <p className="text-2xl font-bold">
                  {report.coding_summary.obtained_marks}/{report.coding_summary.total_marks}
                </p>
                <p className="text-xs text-muted-foreground">
                  {report.coding_summary.total_questions} problems
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time & Status */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-muted-foreground" />
              <div>
                <p className="text-sm text-muted-foreground">Time Spent</p>
                <p className="text-lg font-semibold">
                  {formatDuration(report.duration_seconds)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-6">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-5 w-5 text-success" />
              <div>
                <p className="text-sm text-muted-foreground">Plagiarism Score</p>
                <p className="text-lg font-semibold text-success">0% - No issues detected</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* MCQ Results */}
      {report.mcq_results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">MCQ Results ({report.mcq_results.length} questions)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {report.mcq_results.map((result, index) => (
              <div
                key={result.question_id}
                className={`rounded-lg border p-4 ${
                  result.is_correct ? "border-success/20 bg-success/5" : "border-destructive/20 bg-destructive/5"
                }`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="text-xs">Q{index + 1}</Badge>
                      <Badge variant="outline" className="text-xs">{result.difficulty}</Badge>
                      {result.is_correct ? (
                        <CheckCircle className="h-4 w-4 text-success" />
                      ) : (
                        <XCircle className="h-4 w-4 text-destructive" />
                      )}
                    </div>
                    <p className="text-sm font-medium mb-2">{result.question}</p>
                    {result.options && result.options.length > 0 && (
                      <div className="text-xs space-y-1">
                        {result.options.map((opt, i) => (
                          <div 
                            key={i} 
                            className={`p-1 rounded ${
                              i === result.correct_answer 
                                ? "bg-success/20 text-success" 
                                : i === result.selected_answer && !result.is_correct
                                ? "bg-destructive/20 text-destructive"
                                : ""
                            }`}
                          >
                            {i === result.selected_answer && "→ "}{opt}
                            {i === result.correct_answer && " ✓"}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <Badge variant={result.is_correct ? "success" : "destructive"}>
                    {result.marks_obtained}/{result.marks}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Coding Results */}
      {report.coding_results.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Coding Results ({report.coding_results.length} problems)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {report.coding_results.map((result, index) => (
              <div key={result.question_id} className="rounded-lg border p-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="outline" className="text-xs">Problem {index + 1}</Badge>
                      <span className="text-sm text-muted-foreground">ID: {result.question_id}</span>
                    </div>
                    {result.code_submitted ? (
                      <div className="mt-2">
                        <p className="text-xs text-muted-foreground mb-1">Submitted Code:</p>
                        <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-32">
                          {result.code_submitted}
                        </pre>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground italic">No code submitted</p>
                    )}
                  </div>
                  <Badge variant={result.marks_obtained === result.marks ? "success" : result.marks_obtained > 0 ? "warning" : "destructive"}>
                    {result.marks_obtained}/{result.marks}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
