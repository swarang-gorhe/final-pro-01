import { Link, useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CheckCircle, Home, Mail, Phone } from "lucide-react";

export default function TestSubmitted() {
  const { assignmentId } = useParams<{ assignmentId: string }>();

  return (
    <div className="flex min-h-[80vh] items-center justify-center">
      <Card className="max-w-lg text-center animate-slide-up">
        <CardHeader>
          <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-success/10">
            <CheckCircle className="h-10 w-10 text-success" />
          </div>
          <CardTitle className="text-2xl">Test Submitted Successfully!</CardTitle>
          <CardDescription className="text-base mt-2">
            Thank you for completing the assessment
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="bg-muted/50 rounded-lg p-4 text-left space-y-3">
            <p className="text-muted-foreground">
              Your responses have been recorded and submitted for evaluation. Our team will review your submission carefully.
            </p>
            <p className="text-muted-foreground">
              You will be contacted by our HR team within <strong>3-5 business days</strong> regarding the next steps in the hiring process.
            </p>
          </div>
          
          <div className="border-t pt-4 space-y-2">
            <p className="text-sm font-medium">Have questions? Contact us:</p>
            <div className="flex items-center justify-center gap-4 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Mail className="h-4 w-4" />
                hr@talentshire.com
              </span>
              <span className="flex items-center gap-1">
                <Phone className="h-4 w-4" />
                +91-XXXXXXXXXX
              </span>
            </div>
          </div>

          <p className="text-sm text-muted-foreground italic">
            We appreciate your time and effort. Best of luck!
          </p>

          <Button asChild variant="outline" className="w-full">
            <Link to="/candidate/tests">
              <Home className="mr-2 h-4 w-4" />
              Return to Dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
