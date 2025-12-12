import { useParams, Link, useNavigate } from "react-router-dom";
import { useCandidateTestStore } from "@/store/candidateTestStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  ArrowLeft,
  Clock,
  FileText,
  Code,
  AlertTriangle,
  CheckCircle,
  Play,
  Loader2,
} from "lucide-react";
import { useState, useEffect } from "react";
import { assignmentApi, testApi } from "@/services/api";

interface Assignment {
  assignment_id: string;
  test_id: string;
  status: string;
  scheduled_start_time: string | null;
  scheduled_end_time: string | null;
}

interface Test {
  test_id: string;
  test_name: string;
  description: string;
  duration_minutes: number;
  total_marks: number;
  passing_marks: number;
  status: string;
}

export default function TestInstructions() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const { initSession, setState } = useCandidateTestStore();
  const [agreed, setAgreed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [test, setTest] = useState<Test | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      if (!assignmentId) {
        setError("No assignment ID provided");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        // Fetch assignment details
        const assignmentResp = await assignmentApi.getAssignment(assignmentId);
        console.log("Assignment response:", assignmentResp);
        
        if (!assignmentResp.data) {
          setError("Assignment not found");
          setLoading(false);
          return;
        }
        
        const assignmentData = assignmentResp.data;
        setAssignment(assignmentData);

        // Fetch test details
        const testId = assignmentData.test_id;
        const testResp = await testApi.getTest(testId);
        console.log("Test response:", testResp);
        
        if (!testResp.data) {
          setError("Test not found");
          setLoading(false);
          return;
        }
        
        setTest(testResp.data);
      } catch (err) {
        console.error("Error fetching data:", err);
        setError("Failed to load test details");
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [assignmentId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error || !assignment || !test) {
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <h2 className="text-2xl font-semibold">{error || "Test not found"}</h2>
        <Button asChild className="mt-4">
          <Link to="/candidate/tests">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Tests
          </Link>
        </Button>
      </div>
    );
  }

  const handleStartTest = () => {
    // Initialize session with data from API
    initSession(
      assignment.assignment_id,
      test.test_id,
      test.duration_minutes,
      [], // MCQ questions will be fetched separately
      []  // Coding questions will be fetched separately
    );
    setState("ACTIVE");
    navigate(`/candidate/test/${assignmentId}`);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6 animate-fade-in">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/candidate/tests">
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Tests
        </Link>
      </Button>

      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-2xl">{test.test_name}</CardTitle>
          <CardDescription>{test.description}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Test Info */}
          <div className="grid grid-cols-2 gap-4 rounded-lg bg-muted/50 p-4">
            <div className="flex flex-col items-center gap-2">
              <Clock className="h-8 w-8 text-primary" />
              <p className="text-sm text-muted-foreground">Duration</p>
              <p className="text-xl font-bold">{test.duration_minutes} min</p>
            </div>
            <div className="flex flex-col items-center gap-2">
              <FileText className="h-8 w-8 text-primary" />
              <p className="text-sm text-muted-foreground">Total Marks</p>
              <p className="text-xl font-bold">{test.total_marks}</p>
            </div>
          </div>

          {/* Instructions */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-warning" />
              Important Instructions
            </h3>
            <ul className="space-y-3">
              {[
                "This is a timed test. Once started, the timer cannot be paused.",
                "Ensure you have a stable internet connection before starting.",
                "Do not refresh or close the browser during the test.",
                "Your answers are auto-saved every 15 seconds.",
                "You can navigate between questions using the sidebar.",
                "For coding questions, you can run your code to see the output.",
                "Submit your test before the timer runs out.",
                "Any form of cheating or plagiarism will result in disqualification.",
              ].map((instruction, index) => (
                <li key={index} className="flex items-start gap-2 text-sm">
                  <CheckCircle className="h-4 w-4 text-success mt-0.5 flex-shrink-0" />
                  <span>{instruction}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Agreement */}
          <div className="flex items-center space-x-2 rounded-lg border p-4">
            <Checkbox
              id="agreement"
              checked={agreed}
              onCheckedChange={(checked) => setAgreed(checked as boolean)}
            />
            <label
              htmlFor="agreement"
              className="text-sm leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
            >
              I have read and understood all the instructions. I agree to follow the rules and understand that violations may result in disqualification.
            </label>
          </div>

          {/* Start Button */}
          <Button
            variant="gradient"
            size="xl"
            className="w-full"
            disabled={!agreed}
            onClick={handleStartTest}
          >
            <Play className="mr-2 h-5 w-5" />
            Start Test
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
