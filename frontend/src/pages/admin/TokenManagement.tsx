import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/ui/use-toast";
import { adminTokenApi } from "@/services/api";
import { Copy, Trash2 } from "lucide-react";

/**
 * Token Management Page
 * Admin endpoint to generate and manage candidate access tokens
 * Portal 1: Admin & Test Setting
 */
export default function TokenManagement() {
  const { toast } = useToast();
  const [testId, setTestId] = useState("");
  const [candidateEmail, setCandidateEmail] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [tokens, setTokens] = useState<any[]>([]);
  const [isLoadingTokens, setIsLoadingTokens] = useState(false);

  // Load tokens when testId changes
  useEffect(() => {
    if (testId) {
      loadTokens();
    }
  }, [testId]);

  const loadTokens = async () => {
    if (!testId) return;
    
    setIsLoadingTokens(true);
    try {
      const response = await adminTokenApi.getTestTokens(testId);
      if (response.success) {
        setTokens(response.data.tokens || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to load tokens",
        variant: "destructive",
      });
    } finally {
      setIsLoadingTokens(false);
    }
  };

  const handleGenerateToken = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!testId.trim() || !candidateEmail.trim()) {
      toast({
        title: "Error",
        description: "Please enter test ID and candidate email",
        variant: "destructive",
      });
      return;
    }

    setIsGenerating(true);
    try {
      const response = await adminTokenApi.generateToken(testId, candidateEmail);
      
      if (response.success) {
        toast({
          title: "Success",
          description: "Token generated successfully!",
        });
        
        // Copy token to clipboard
        await navigator.clipboard.writeText(response.data.token);
        toast({
          title: "Copied",
          description: "Token copied to clipboard",
        });
        
        // Reload tokens
        await loadTokens();
        
        // Reset form
        setCandidateEmail("");
      } else {
        toast({
          title: "Error",
          description: response.error || "Failed to generate token",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to generate token",
        variant: "destructive",
      });
    } finally {
      setIsGenerating(false);
    }
  };

  const handleRevokeToken = async (token: string) => {
    if (!confirm("Are you sure you want to revoke this token?")) return;

    try {
      const response = await adminTokenApi.revokeToken(token);
      
      if (response.success) {
        toast({
          title: "Success",
          description: "Token revoked successfully",
        });
        await loadTokens();
      } else {
        toast({
          title: "Error",
          description: "Failed to revoke token",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to revoke token",
        variant: "destructive",
      });
    }
  };

  const copyToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: "Copied",
        description: "Copied to clipboard",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to copy",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Token Management</h1>
        <p className="text-gray-500">Generate and manage candidate access tokens</p>
      </div>

      {/* Generate Token Card */}
      <Card>
        <CardHeader>
          <CardTitle>Generate New Token</CardTitle>
          <CardDescription>Create a new access token for a candidate</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGenerateToken} className="space-y-4">
            <div className="grid md:grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Test ID (UUID)</label>
                <Input
                  type="text"
                  placeholder="e.g., 550e8400-e29b-41d4-a716-446655440000"
                  value={testId}
                  onChange={(e) => setTestId(e.target.value)}
                  disabled={isGenerating}
                />
              </div>

              <div>
                <label className="text-sm font-medium">Candidate Email</label>
                <Input
                  type="email"
                  placeholder="candidate@example.com"
                  value={candidateEmail}
                  onChange={(e) => setCandidateEmail(e.target.value)}
                  disabled={isGenerating}
                />
              </div>

              <div className="flex items-end">
                <Button 
                  type="submit"
                  className="w-full"
                  disabled={isGenerating}
                >
                  {isGenerating ? "Generating..." : "Generate Token"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Active Tokens List */}
      {testId && (
        <Card>
          <CardHeader>
            <CardTitle>Active Tokens for Test {testId.substring(0, 8)}...</CardTitle>
            <CardDescription>Total: {tokens.length} active tokens</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingTokens ? (
              <div className="text-center py-8">Loading tokens...</div>
            ) : tokens.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                No active tokens yet. Generate one above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Email</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tokens.map((token, idx) => (
                      <TableRow key={idx}>
                        <TableCell>{token.candidate_email}</TableCell>
                        <TableCell className="text-sm">
                          {new Date(token.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-sm">
                          {new Date(token.expires_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell>
                          <span className={`px-2 py-1 rounded text-sm ${
                            token.is_used 
                              ? 'bg-gray-100 text-gray-700' 
                              : 'bg-green-100 text-green-700'
                          }`}>
                            {token.is_used ? 'Used' : 'Active'}
                          </span>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => copyToClipboard(token.token_id)}
                            >
                              <Copy className="w-4 h-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => handleRevokeToken(token.token_id)}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Instructions */}
      <Card className="bg-blue-50">
        <CardHeader>
          <CardTitle>How to Use</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>1. Enter a Test ID (UUID) and Candidate Email</p>
          <p>2. Click "Generate Token" to create a secure access token</p>
          <p>3. The token will be automatically copied to your clipboard</p>
          <p>4. Share the token with the candidate (via email, etc.)</p>
          <p>5. Candidate can use the token to login to the Candidate Portal</p>
          <p>6. Token is valid for 24 hours from generation</p>
        </CardContent>
      </Card>
    </div>
  );
}
