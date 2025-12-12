import { useState } from "react";
import { useTestStore } from "@/store/testStore";
import { apiClient } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Trash2, Calendar, Copy, Check, Link as LinkIcon, Loader2 } from "lucide-react";
import { toast } from "sonner";

export function TestCreateAssign() {
  const { testCreation, addAssignment, removeAssignment } = useTestStore();
  const [candidateName, setCandidateName] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const generateLoginLink = (token: string, email: string) => {
    const baseUrl = window.location.origin;
    return `${baseUrl}/candidate/login?token=${encodeURIComponent(token)}&email=${encodeURIComponent(email)}`;
  };

  const handleAddCandidate = async () => {
    if (!candidateName || !candidateEmail || !startDate || !endDate) {
      toast.error("Please fill all fields");
      return;
    }

    setIsAdding(true);
    try {
      // Register candidate in database
      const response: any = await apiClient.registerCandidate({
        full_name: candidateName,
        email: candidateEmail,
      });

      if (response?.success && response?.data) {
        const { candidate_id, token } = response.data;
        const loginLink = generateLoginLink(token, candidateEmail);

        addAssignment({
          testId: "",
          candidateId: candidate_id,
          candidateName,
          candidateEmail,
          scheduledStartTime: new Date(startDate).toISOString(),
          scheduledEndTime: new Date(endDate).toISOString(),
          token: token,
          loginLink: loginLink,
        });

        toast.success(`Candidate ${candidateName} registered successfully!`);
        setCandidateName("");
        setCandidateEmail("");
      } else {
        throw new Error(response?.error || "Failed to register candidate");
      }
    } catch (error: any) {
      console.error("Error adding candidate:", error);
      toast.error(error?.message || "Failed to add candidate");
    } finally {
      setIsAdding(false);
    }
  };

  const copyToken = (token: string) => {
    navigator.clipboard.writeText(token);
    setCopiedToken(token);
    toast.success("Token copied!");
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const copyLink = (link: string) => {
    navigator.clipboard.writeText(link);
    setCopiedLink(link);
    toast.success("Login link copied!");
    setTimeout(() => setCopiedLink(null), 2000);
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Assign Candidates</CardTitle>
          <CardDescription>
            Add candidates and generate login credentials
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Schedule - Compact Grid */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="startDate" className="text-xs flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                Start Date & Time
              </Label>
              <Input
                id="startDate"
                type="datetime-local"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="endDate" className="text-xs flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                End Date & Time
              </Label>
              <Input
                id="endDate"
                type="datetime-local"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-9"
              />
            </div>
          </div>

          {/* Add Candidate Form - Compact */}
          <div className="flex items-end gap-2">
            <div className="flex-1 space-y-1">
              <Label htmlFor="candidateName" className="text-xs">Name</Label>
              <Input
                id="candidateName"
                placeholder="John Doe"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                className="h-9"
              />
            </div>
            <div className="flex-1 space-y-1">
              <Label htmlFor="candidateEmail" className="text-xs">Email</Label>
              <Input
                id="candidateEmail"
                type="email"
                placeholder="john@example.com"
                value={candidateEmail}
                onChange={(e) => setCandidateEmail(e.target.value)}
                className="h-9"
              />
            </div>
            <Button
              onClick={handleAddCandidate}
              disabled={!candidateName || !candidateEmail || !startDate || !endDate || isAdding}
              size="sm"
              className="h-9"
            >
              {isAdding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Plus className="mr-1 h-4 w-4" />
                  Add
                </>
              )}
            </Button>
          </div>

          {/* Candidates List - Compact with Login Links */}
          {testCreation.assignments.length > 0 && (
            <div className="rounded-md border max-h-[280px] overflow-auto">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead className="py-2">Candidate</TableHead>
                    <TableHead className="py-2">Credentials</TableHead>
                    <TableHead className="py-2">Schedule</TableHead>
                    <TableHead className="py-2 w-10"></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {testCreation.assignments.map((assignment: any) => (
                    <TableRow key={assignment.candidateId} className="text-xs">
                      <TableCell className="py-2">
                        <div>
                          <div className="font-medium">{assignment.candidateName}</div>
                          <div className="text-muted-foreground text-[10px]">{assignment.candidateEmail}</div>
                        </div>
                      </TableCell>
                      <TableCell className="py-2">
                        <div className="space-y-1">
                          {/* Token with copy */}
                          <div className="flex items-center gap-1">
                            <code className="text-[10px] bg-muted px-1.5 py-0.5 rounded max-w-[80px] truncate">
                              {assignment.token?.slice(0, 12)}...
                            </code>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-5 w-5"
                              onClick={() => copyToken(assignment.token)}
                              title="Copy token"
                            >
                              {copiedToken === assignment.token ? (
                                <Check className="h-3 w-3 text-green-500" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                            </Button>
                          </div>
                          {/* Login Link */}
                          {assignment.loginLink && (
                            <div className="flex items-center gap-1">
                              <span className="text-[10px] text-blue-600">Login link</span>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-5 w-5"
                                onClick={() => copyLink(assignment.loginLink)}
                                title="Copy login link"
                              >
                                {copiedLink === assignment.loginLink ? (
                                  <Check className="h-3 w-3 text-green-500" />
                                ) : (
                                  <LinkIcon className="h-3 w-3 text-blue-500" />
                                )}
                              </Button>
                            </div>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="py-2 text-muted-foreground">
                        <div className="text-[10px]">
                          {new Date(assignment.scheduledStartTime).toLocaleDateString()}
                          {" - "}
                          {new Date(assignment.scheduledEndTime).toLocaleDateString()}
                        </div>
                      </TableCell>
                      <TableCell className="py-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeAssignment(assignment.candidateId)}
                          className="h-6 w-6 text-destructive hover:text-destructive"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {testCreation.assignments.length === 0 && (
            <div className="text-center py-4 text-muted-foreground border-2 border-dashed rounded-lg">
              <p className="text-sm">No candidates added yet.</p>
              <p className="text-xs">Add candidates to generate their login credentials.</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
