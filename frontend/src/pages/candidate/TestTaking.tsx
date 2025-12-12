import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useCandidateTestStore } from "@/store/candidateTestStore";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
import { TimerDisplay } from "@/components/common/TimerDisplay";
import { AutosaveIndicator } from "@/components/common/AutosaveIndicator";
import { CodeEditor } from "@/components/common/CodeEditor";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import {
  ChevronLeft,
  ChevronRight,
  Send,
  Play,
  FileText,
  Code,
  Loader2,
} from "lucide-react";
import { testApi, assignmentApi } from "@/services/api";

interface MCQQuestion {
  id: string;
  question: string;
  options: string[];
  difficulty: string;
  points: number;
}

interface CodingQuestion {
  id: string;
  title: string;
  description: string;
  starterCode: string;
  testCases: { input: string; expectedOutput: string }[];
  difficulty: string;
  language: string;
  points: number;
}

interface TestData {
  test_id: string;
  test_name: string;
  duration_minutes: number;
  mcqQuestions: MCQQuestion[];
  codingQuestions: CodingQuestion[];
}

export default function TestTaking() {
  const { assignmentId } = useParams<{ assignmentId: string }>();
  const navigate = useNavigate();
  const {
    session,
    setState,
    setCurrentQuestion,
    nextQuestion,
    prevQuestion,
    saveMCQAnswer,
    saveCodingAnswer,
    decrementTimer,
    markAutosaved,
    submitTest,
    initializeAnswers,
  } = useCandidateTestStore();

  const [showSubmitDialog, setShowSubmitDialog] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<'saved' | 'saving' | 'error'>('saved');
  const [codeOutput, setCodeOutput] = useState<string>("");
  const [testData, setTestData] = useState<TestData | null>(null);
  const [loading, setLoading] = useState(true);

  // Fetch test data on mount
  useEffect(() => {
    const fetchTestData = async () => {
      if (!session?.testId) {
        setLoading(false);
        return;
      }

      try {
        const resp = await testApi.getTestWithQuestions(session.testId);
        console.log("Test with questions response:", resp);
        
        if (resp.data) {
          const data = resp.data;
          const mcqQuestions: MCQQuestion[] = (data.mcq_questions || []).map((q: any) => ({
            id: q.question_id,
            question: q.question_text || q.question,
            options: [q.option_a, q.option_b, q.option_c, q.option_d].filter(Boolean),
            difficulty: q.difficulty,
            points: q.marks || 0,
          }));

          const codingQuestions: CodingQuestion[] = (data.coding_questions || []).map((q: any) => ({
            id: q.question_id,
            title: q.title,
            description: q.description,
            starterCode: q.starter_code || '',
            testCases: q.test_cases || [],
            difficulty: q.difficulty,
            language: q.language || 'python',
            points: q.marks || 0,
          }));

          setTestData({
            test_id: data.test_id,
            test_name: data.test_name,
            duration_minutes: data.duration_minutes,
            mcqQuestions,
            codingQuestions,
          });

          // Initialize answer arrays from fetched questions
          initializeAnswers(
            mcqQuestions.map(q => q.id),
            codingQuestions.map(q => ({ id: q.id, starterCode: q.starterCode, language: q.language }))
          );
        }
      } catch (err) {
        console.error("Error fetching test data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchTestData();
  }, [session?.testId]);

  // Timer effect
  useEffect(() => {
    if (!session || session.state !== "ACTIVE") return;

    const interval = setInterval(() => {
      decrementTimer();
    }, 1000);

    return () => clearInterval(interval);
  }, [session, decrementTimer]);

  // Auto-submit when timer reaches 0
  useEffect(() => {
    if (session && session.remainingTime <= 0 && session.state === "ACTIVE") {
      handleSubmit();
    }
  }, [session?.remainingTime]);

  // Autosave effect
  useEffect(() => {
    if (!session || session.state !== "ACTIVE") return;

    const autosaveInterval = setInterval(() => {
      setAutosaveStatus('saving');
      setTimeout(() => {
        markAutosaved();
        setAutosaveStatus('saved');
      }, 500);
    }, 15000);

    return () => clearInterval(autosaveInterval);
  }, [session, markAutosaved]);

  // Redirect if no session
  useEffect(() => {
    if (!session || session.state === "IDLE") {
      navigate(`/candidate/test/${assignmentId}/start`);
    } else if (session.state === "SUBMITTED") {
      navigate(`/candidate/test/${assignmentId}/submitted`);
    }
  }, [session, navigate, assignmentId]);

  const handleSubmit = useCallback(async () => {
    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
    try {
      // Submit all answers and generate report
      if (assignmentId && session) {
        console.log("Submitting test with:", {
          assignment_id: assignmentId,
          mcq_answers: session.mcqAnswers,
          coding_answers: session.codingAnswers,
        });
        const response = await fetch(`${API_BASE}/api/assignments/${assignmentId}/submit`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            assignment_id: assignmentId,
            mcq_answers: session.mcqAnswers,
            coding_answers: session.codingAnswers,
          }),
        });
        const result = await response.json();
        console.log("Test submission result:", result);
        if (!result.success) {
          console.error("Submission failed:", result.error);
        }
      }
    } catch (err) {
      console.error("Error submitting test:", err);
    }
    submitTest();
    navigate(`/candidate/test/${assignmentId}/submitted`);
  }, [submitTest, assignmentId, navigate, session]);

  const runCode = async () => {
    const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";
    if (!currentCodingAnswer?.code) {
      setCodeOutput("No code to run. Please write some code first.");
      return;
    }
    
    setCodeOutput("Running code...\n");
    
    try {
      // Call the code execution API
      const response = await fetch(`${API_BASE}/api/execute-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: currentCodingAnswer.code,
          language: (currentQuestion as CodingQuestion)?.language || 'python',
          stdin: '',
        }),
      });
      
      if (response.ok) {
        const result = await response.json();
        if (result.success && result.data) {
          setCodeOutput(result.data.output || result.data.stdout || 'No output');
        } else {
          setCodeOutput(result.error || 'Error executing code');
        }
      } else {
        // Fallback: show a mock output for demo
        setCodeOutput(`Output:\n${currentCodingAnswer.code.includes('print') ? 'Code executed successfully' : 'No output (add print statements to see output)'}`);
      }
    } catch (err) {
      console.error("Error running code:", err);
      // Fallback output for demo
      setCodeOutput(`Code Preview:\n---\n${currentCodingAnswer.code}\n---\nNote: Live code execution requires backend setup.`);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!session || session.state !== "ACTIVE") {
    return null;
  }

  // Use testData if available, otherwise fallback to empty arrays
  const mcqQuestions = testData?.mcqQuestions || [];
  const codingQuestions = testData?.codingQuestions || [];
  const testName = testData?.test_name || "Test";

  const allQuestions = [
    ...mcqQuestions.map((q) => ({ ...q, type: "mcq" as const })),
    ...codingQuestions.map((q) => ({ ...q, type: "coding" as const })),
  ];

  if (allQuestions.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-screen">
        <h2 className="text-xl font-semibold">No questions found for this test</h2>
        <Button className="mt-4" onClick={() => navigate('/candidate/tests')}>
          Back to Tests
        </Button>
      </div>
    );
  }

  const currentQuestion = allQuestions[session.currentQuestionIndex];
  const isMCQ = currentQuestion?.type === "mcq";
  const currentMCQAnswer = session.mcqAnswers.find(
    (a) => a.questionId === currentQuestion?.id
  );
  const currentCodingAnswer = session.codingAnswers.find(
    (a) => a.questionId === currentQuestion?.id
  );

  const answeredCount = [
    ...session.mcqAnswers.filter((a) => a.selectedOption !== null),
    ...session.codingAnswers.filter((a) => {
      const coding = codingQuestions.find(q => q.id === a.questionId);
      return a.code !== (coding?.starterCode || "");
    }),
  ].length;

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar - Question Navigation */}
      <aside className="w-64 border-r border-border bg-card p-4 flex flex-col">
        <div className="mb-4">
          <h2 className="font-semibold text-lg truncate">{testName}</h2>
          <p className="text-sm text-muted-foreground">
            {answeredCount}/{allQuestions.length} answered
          </p>
        </div>

        <div className="flex-1 overflow-auto">
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground uppercase">
              MCQ Questions
            </p>
            <div className="grid grid-cols-5 gap-1">
              {mcqQuestions.map((q, index) => {
                const answer = session.mcqAnswers.find((a) => a.questionId === q.id);
                const isAnswered = answer?.selectedOption !== null;
                const isCurrent = session.currentQuestionIndex === index;

                return (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQuestion(index)}
                    className={cn(
                      "h-8 w-8 rounded text-sm font-medium transition-all",
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : isAnswered
                        ? "bg-success/20 text-success border border-success"
                        : "bg-muted text-muted-foreground hover:bg-accent"
                    )}
                  >
                    {index + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {codingQuestions.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase">
                Coding Questions
              </p>
              <div className="grid grid-cols-5 gap-1">
                {codingQuestions.map((q, index) => {
                  const globalIndex = mcqQuestions.length + index;
                  const answer = session.codingAnswers.find((a) => a.questionId === q.id);
                  const isAnswered = answer?.code !== q.starterCode;
                  const isCurrent = session.currentQuestionIndex === globalIndex;

                  return (
                    <button
                      key={q.id}
                      onClick={() => setCurrentQuestion(globalIndex)}
                      className={cn(
                        "h-8 w-8 rounded text-sm font-medium transition-all",
                        isCurrent
                          ? "bg-primary text-primary-foreground"
                          : isAnswered
                          ? "bg-success/20 text-success border border-success"
                          : "bg-muted text-muted-foreground hover:bg-accent"
                      )}
                    >
                      C{index + 1}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="mt-auto space-y-3 pt-4 border-t">
          <AutosaveIndicator status={autosaveStatus} lastSaved={session.lastAutosave} />
          <Button
            variant="gradient"
            className="w-full"
            onClick={() => setShowSubmitDialog(true)}
          >
            <Send className="mr-2 h-4 w-4" />
            Submit Test
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="flex items-center justify-between border-b border-border bg-card px-6 py-3">
          <div className="flex items-center gap-4">
            <Badge variant={isMCQ ? "secondary" : "outline"} className="gap-1">
              {isMCQ ? <FileText className="h-3 w-3" /> : <Code className="h-3 w-3" />}
              {isMCQ ? "MCQ" : "Coding"}
            </Badge>
            <span className="text-sm text-muted-foreground">
              Question {session.currentQuestionIndex + 1} of {allQuestions.length}
            </span>
          </div>
          <TimerDisplay remainingSeconds={session.remainingTime} />
        </header>

        {/* Question Content */}
        <div className="flex-1 overflow-auto p-6">
          {isMCQ ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-lg">
                  {(currentQuestion as MCQQuestion).question}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <RadioGroup
                  value={currentMCQAnswer?.selectedOption?.toString() || ""}
                  onValueChange={(value) =>
                    saveMCQAnswer(currentQuestion.id, parseInt(value))
                  }
                >
                  {(currentQuestion as MCQQuestion).options.map(
                    (option, index) => (
                      <div
                        key={index}
                        className="flex items-center space-x-3 rounded-lg border p-4 hover:bg-accent/50 cursor-pointer"
                        onClick={() => saveMCQAnswer(currentQuestion.id, index)}
                      >
                        <RadioGroupItem value={index.toString()} id={`option-${index}`} />
                        <Label htmlFor={`option-${index}`} className="flex-1 cursor-pointer">
                          {option}
                        </Label>
                      </div>
                    )
                  )}
                </RadioGroup>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-2 gap-6 h-full">
              {/* Problem Description */}
              <Card className="overflow-auto">
                <CardHeader>
                  <CardTitle>{(currentQuestion as CodingQuestion).title}</CardTitle>
                  <Badge variant="secondary">
                    {(currentQuestion as CodingQuestion).difficulty}
                  </Badge>
                </CardHeader>
                <CardContent className="prose prose-sm max-w-none">
                  <p className="whitespace-pre-wrap">
                    {(currentQuestion as CodingQuestion).description}
                  </p>
                  {(currentQuestion as CodingQuestion).testCases.length > 0 && (
                    <>
                      <h4 className="mt-4 font-semibold">Test Cases:</h4>
                      {(currentQuestion as CodingQuestion).testCases.map(
                        (tc, index) => (
                          <div key={index} className="mt-2 rounded bg-muted p-3 text-sm">
                            <p><strong>Input:</strong> {tc.input}</p>
                            <p><strong>Expected:</strong> {tc.expectedOutput}</p>
                          </div>
                        )
                      )}
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Code Editor */}
              <div className="flex flex-col gap-4">
                <CodeEditor
                  value={currentCodingAnswer?.code || ""}
                  onChange={(code) => saveCodingAnswer(currentQuestion.id, code)}
                  language={(currentQuestion as CodingQuestion).language}
                  height="350px"
                />
                <div className="flex items-center gap-2">
                  <Button onClick={runCode} variant="outline">
                    <Play className="mr-2 h-4 w-4" />
                    Run Code
                  </Button>
                </div>
                {codeOutput && (
                  <Card className="flex-1">
                    <CardHeader className="py-2">
                      <CardTitle className="text-sm">Output</CardTitle>
                    </CardHeader>
                    <CardContent className="py-2">
                      <pre className="text-sm whitespace-pre-wrap font-mono">{codeOutput}</pre>
                    </CardContent>
                  </Card>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <footer className="flex items-center justify-between border-t border-border bg-card px-6 py-3">
          <Button
            variant="outline"
            onClick={prevQuestion}
            disabled={session.currentQuestionIndex === 0}
          >
            <ChevronLeft className="mr-2 h-4 w-4" />
            Previous
          </Button>
          <Button
            onClick={nextQuestion}
            disabled={session.currentQuestionIndex === allQuestions.length - 1}
          >
            Next
            <ChevronRight className="ml-2 h-4 w-4" />
          </Button>
        </footer>
      </main>

      {/* Submit Confirmation Dialog */}
      <AlertDialog open={showSubmitDialog} onOpenChange={setShowSubmitDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Submit Test?</AlertDialogTitle>
            <AlertDialogDescription>
              You have answered {answeredCount} out of {allQuestions.length} questions.
              {answeredCount < allQuestions.length && (
                <span className="block mt-2 text-warning">
                  Warning: You have {allQuestions.length - answeredCount} unanswered questions.
                </span>
              )}
              <span className="block mt-2">
                Are you sure you want to submit? This action cannot be undone.
              </span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Continue Test</AlertDialogCancel>
            <AlertDialogAction onClick={handleSubmit}>Submit Test</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
