import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { useTestStore } from "@/store/testStore";
import { useAuthStore } from "@/store/authStore";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { Check } from "lucide-react";
import { TestCreateInfo } from "@/components/test-create/TestCreateInfo";
import { TestCreateQuestions } from "@/components/test-create/TestCreateQuestions";
import { TestCreateAssign } from "@/components/test-create/TestCreateAssign";
import { TestCreateReview } from "@/components/test-create/TestCreateReview";
import { toast } from "sonner";

const steps = [
  { id: 1, title: "Basic Info" },
  { id: 2, title: "Questions" },
  { id: 3, title: "Assignment" },
  { id: 4, title: "Review" },
];

export default function TestCreate() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const {
    testCreation,
    setCreationStep,
    resetTestCreation,
    createTest,
    createAssignment,
  } = useTestStore();
  
  // Reset form when component mounts
  useEffect(() => {
    resetTestCreation();
  }, [resetTestCreation]);

  const currentStep = testCreation.step;
  const progress = (currentStep / steps.length) * 100;

  const handleNext = () => {
    if (currentStep < steps.length) {
      setCreationStep(currentStep + 1);
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      setCreationStep(currentStep - 1);
    }
  };

  const handlePublish = async () => {
    try {
      const test = await createTest({
        test_name: testCreation.basicInfo.name,
        description: testCreation.basicInfo.description,
        duration_minutes: testCreation.basicInfo.duration,
        status: "active",
        total_marks: 100,
        passing_marks: 50,
      });

      if (!test?.test_id) {
        throw new Error("Failed to create test - no test ID returned");
      }

      // Link MCQ questions to the test
      const { selectedMCQs, selectedCoding } = testCreation;
      let orderIndex = 0;

      if (selectedMCQs && selectedMCQs.length > 0) {
        console.log(`Linking ${selectedMCQs.length} MCQ questions to test ${test.test_id}`);
        for (const mcqId of selectedMCQs) {
          try {
            const { testApi } = await import("@/services/api");
            await testApi.addQuestionToTest(test.test_id, mcqId, 'multiple_choice', orderIndex++);
            console.log(`Linked MCQ ${mcqId} to test`);
          } catch (err) {
            console.error(`Failed to link MCQ ${mcqId}:`, err);
          }
        }
      }

      // Link coding questions to the test
      if (selectedCoding && selectedCoding.length > 0) {
        console.log(`Linking ${selectedCoding.length} coding questions to test ${test.test_id}`);
        for (const codingId of selectedCoding) {
          try {
            const { testApi } = await import("@/services/api");
            await testApi.addQuestionToTest(test.test_id, codingId, 'coding', orderIndex++);
            console.log(`Linked coding question ${codingId} to test`);
          } catch (err) {
            console.error(`Failed to link coding question ${codingId}:`, err);
          }
        }
      }

      // Create assignments for all candidates in the assignment list
      const { assignments } = testCreation;
      if (assignments.length > 0 && test?.test_id) {
        console.log(`Creating ${assignments.length} assignments for test ${test.test_id}`);
        for (const assignment of assignments) {
          try {
            await createAssignment({
              test_id: test.test_id,
              candidate_id: assignment.candidateId,
              candidate_email: assignment.candidateEmail,
              candidate_name: assignment.candidateName,
              scheduled_start_time: assignment.scheduledStartTime,
              scheduled_end_time: assignment.scheduledEndTime,
            });
            console.log(`Assignment created for candidate ${assignment.candidateEmail}`);
          } catch (assignError) {
            console.error(`Failed to create assignment for ${assignment.candidateEmail}:`, assignError);
            // Continue with other assignments even if one fails
          }
        }
      }

      toast.success("Test created successfully!");
      navigate("/tests");
    } catch (error) {
      console.error("Error creating test:", error);
      toast.error("Failed to create test");
    }
  };

  const canProceed = () => {
    switch (currentStep) {
      case 1:
        return testCreation.basicInfo.name && testCreation.basicInfo.duration > 0;
      case 2:
        return true; // Questions are optional - can add later
      case 3:
        return true; // Assignment is optional
      case 4:
        return true;
      default:
        return false;
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-foreground">Create New Test</h1>
        <p className="text-muted-foreground mt-1">
          Build your assessment in a few simple steps
        </p>
      </div>

      {/* Progress */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          {steps.map((step, index) => (
            <div key={step.id} className="flex items-center">
              <div
                className={cn(
                  "flex h-10 w-10 items-center justify-center rounded-full border-2 transition-all",
                  currentStep > step.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : currentStep === step.id
                    ? "border-primary text-primary"
                    : "border-muted text-muted-foreground"
                )}
              >
                {currentStep > step.id ? (
                  <Check className="h-5 w-5" />
                ) : (
                  <span className="text-sm font-semibold">{step.id}</span>
                )}
              </div>
              <span
                className={cn(
                  "ml-2 text-sm font-medium hidden sm:block",
                  currentStep >= step.id ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {step.title}
              </span>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    "mx-4 h-0.5 w-12 lg:w-24",
                    currentStep > step.id ? "bg-primary" : "bg-muted"
                  )}
                />
              )}
            </div>
          ))}
        </div>
        <Progress value={progress} className="h-2" />
      </div>

      {/* Step Content */}
      <div className="min-h-[400px]">
        {currentStep === 1 && <TestCreateInfo />}
        {currentStep === 2 && <TestCreateQuestions />}
        {currentStep === 3 && <TestCreateAssign />}
        {currentStep === 4 && <TestCreateReview />}
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between border-t border-border pt-6">
        <Button
          variant="outline"
          onClick={handlePrev}
          disabled={currentStep === 1}
        >
          Previous
        </Button>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              resetTestCreation();
              navigate("/tests");
            }}
          >
            Cancel
          </Button>
          {currentStep < steps.length ? (
            <Button onClick={handleNext} disabled={!canProceed()}>
              Next
            </Button>
          ) : (
            <Button variant="gradient" onClick={handlePublish} disabled={!canProceed()}>
              Publish Test
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
