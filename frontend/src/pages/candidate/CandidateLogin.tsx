import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/components/ui/use-toast";
import { candidateTokenApi } from "@/services/api";
import { useAuthStore } from "@/store/authStore";

/**
 * Candidate Login Page
 * Token-based login for Portal 2: Candidate Exam
 */
export default function CandidateLogin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!token.trim() || !email.trim()) {
      toast({
        title: "Error",
        description: "Please enter both token and email",
        variant: "destructive",
      });
      return;
    }

    setIsLoading(true);
    try {
      const response = await candidateTokenApi.tokenLogin(token, email);
      
      if (response.success && response.data) {
        // Store auth token
        localStorage.setItem("auth_token", response.data.token);
        localStorage.setItem("user_role", "candidate");
        if (response.data.user && 'test_id' in response.data.user) {
          localStorage.setItem("test_id", (response.data.user as any).test_id);
        }
        
        // Update authStore with user data so CandidateTests can access it
        useAuthStore.setState({
          user: {
            id: response.data.user.user_id,
            user_id: response.data.user.user_id,
            email: response.data.user.email,
            role: "candidate",
            test_id: response.data.user.test_id,
          } as any,
          isAuthenticated: true,
          authToken: response.data.token,
        });
        
        toast({
          title: "Success",
          description: "Login successful! Redirecting to exam...",
        });
        
        // Redirect to candidate tests
        setTimeout(() => navigate("/candidate/tests"), 1000);
      } else {
        toast({
          title: "Login Failed",
          description: response.error || "Invalid token or email",
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Login failed",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Card>
          <CardHeader className="space-y-1">
            <CardTitle className="text-2xl">Candidate Login</CardTitle>
            <CardDescription>
              Enter your token and email to access the exam portal
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Access Token</label>
                <Input
                  type="password"
                  placeholder="Enter your access token"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Email Address</label>
                <Input
                  type="email"
                  placeholder="your@email.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                  required
                />
              </div>

              <Button 
                type="submit" 
                className="w-full"
                disabled={isLoading}
              >
                {isLoading ? "Logging in..." : "Login"}
              </Button>
            </form>

            <div className="mt-6 p-4 bg-blue-50 rounded-lg">
              <p className="text-xs text-gray-600">
                <strong>How to get a token?</strong> Ask your admin to generate one through the Admin Portal.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
