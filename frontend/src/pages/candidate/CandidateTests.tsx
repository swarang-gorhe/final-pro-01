import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Clock, FileText, Code, Calendar, Play, Loader2 } from "lucide-react";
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

export default function CandidateTests() {
  const { user } = useAuthStore();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [tests, setTests] = useState<Map<string, Test>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAssignmentsAndTests = async () => {
      if (!user?.user_id && !user?.id) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        
        const candidateId = user.user_id || user.id;
        console.log("Fetching assignments for candidate:", candidateId);
        
        const assignmentsResp = await assignmentApi.getCandidateAssignments(candidateId);
        console.log("Assignments response:", assignmentsResp);
        
        const assignmentData = assignmentsResp.data || [];
        setAssignments(assignmentData);

        // Fetch test details for each assignment
        const testMap = new Map<string, Test>();
        for (const assignment of assignmentData) {
          if (assignment.test_id && !testMap.has(assignment.test_id)) {
            try {
              const testResp = await testApi.getTest(assignment.test_id);
              if (testResp.data) {
                testMap.set(assignment.test_id, testResp.data);
              }
            } catch (err) {
              console.error(`Failed to fetch test ${assignment.test_id}:`, err);
            }
          }
        }
        setTests(testMap);
      } catch (err) {
        console.error("Error fetching assignments:", err);
        setError("Failed to load assignments");
      } finally {
        setLoading(false);
      }
    };

    fetchAssignmentsAndTests();
  }, [user]);

  const activeAssignments = assignments.filter(
    (a) => a.status === "pending" || a.status === "in_progress"
  );
  
  const upcomingAssignments = assignments.filter((a) => {
    if (a.status !== "pending" || !a.scheduled_start_time) return false;
    const now = new Date();
    const startTime = new Date(a.scheduled_start_time);
    return startTime > now;
  });

  const getTest = (testId: string) => tests.get(testId);

  const isTestAvailable = (assignment: Assignment) => {
    if (!assignment.scheduled_start_time || !assignment.scheduled_end_time) return true;
    const now = new Date();
    const startTime = new Date(assignment.scheduled_start_time);
    const endTime = new Date(assignment.scheduled_end_time);
    return now >= startTime && now <= endTime;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-12">
          <p className="text-destructive">{error}</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Your Tests</h1>
        <p className="text-muted-foreground mt-1">
          View and take your assigned assessments
        </p>
      </div>

      {/* Active Tests */}
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground">Active Tests</h2>
        {activeAssignments.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2">
            {activeAssignments.map((assignment) => {
              const test = getTest(assignment.test_id);
              if (!test) return null;

              const available = isTestAvailable(assignment);

              return (
                <Card key={assignment.assignment_id} className="overflow-hidden">
                  <div className={`h-1 ${available ? "bg-success" : "bg-warning"}`} />
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <div>
                        <CardTitle>{test.test_name}</CardTitle>
                        <CardDescription className="mt-1">
                          {test.description}
                        </CardDescription>
                      </div>
                      <Badge variant={available ? "success" : "warning"}>
                        {available ? "Available" : "Scheduled"}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <Clock className="h-4 w-4" />
                        <span>{test.duration_minutes} min</span>
                      </div>
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <FileText className="h-4 w-4" />
                        <span>{test.total_marks} marks</span>
                      </div>
                    </div>

                    {assignment.scheduled_end_time && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Calendar className="h-4 w-4" />
                        <span>
                          Available until{" "}
                          {new Date(assignment.scheduled_end_time).toLocaleString()}
                        </span>
                      </div>
                    )}

                    <Button
                      asChild
                      className="w-full"
                      disabled={!available}
                      variant={available ? "gradient" : "outline"}
                    >
                      <Link to={`/candidate/test/${assignment.assignment_id}/start`}>
                        <Play className="mr-2 h-4 w-4" />
                        {available ? "Start Test" : "Not Available Yet"}
                      </Link>
                    </Button>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <FileText className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold">No active tests</h3>
              <p className="text-muted-foreground">
                You don't have any tests assigned at the moment
              </p>
            </CardContent>
          </Card>
        )}
      </section>

      {/* Upcoming Tests */}
      {upcomingAssignments.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-foreground">Upcoming Tests</h2>
          <div className="space-y-2">
            {upcomingAssignments.map((assignment) => {
              const test = getTest(assignment.test_id);
              if (!test) return null;

              return (
                <div
                  key={assignment.assignment_id}
                  className="flex items-center justify-between rounded-lg border p-4"
                >
                  <div>
                    <p className="font-medium">{test.test_name}</p>
                    <p className="text-sm text-muted-foreground">
                      Starts{" "}
                      {assignment.scheduled_start_time 
                        ? new Date(assignment.scheduled_start_time).toLocaleString()
                        : "When available"}
                    </p>
                  </div>
                  <Badge variant="pending">Upcoming</Badge>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
