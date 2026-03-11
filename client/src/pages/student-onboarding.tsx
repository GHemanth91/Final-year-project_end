import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { Radio, ArrowLeft, ArrowRight, Loader2, Users } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

export default function StudentOnboarding() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    organisationEmail: "",
    rollNumber: "",
  });
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { refetch } = useAuth();

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.organisationEmail) {
      toast({
        title: "Email required",
        description: "Please enter your organisation email",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch("/api/student/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Failed to complete onboarding");
      }

      toast({
        title: "Welcome to PollFlow!",
        description: "Your student profile has been created.",
      });
      
      await refetch();
      setLocation("/student");
    } catch (error: any) {
      toast({
        title: "Something went wrong",
        description: error.message || "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setLocation("/onboarding")}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <Radio className="w-6 h-6 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-3xl font-bold mb-2">Student Setup</h1>
          <p className="text-muted-foreground">
            Enter your details to join sessions
          </p>
        </div>

        <Card className="p-8">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="organisationEmail">Organisation Email</Label>
              <Input
                id="organisationEmail"
                type="email"
                placeholder="student@university.edu"
                value={formData.organisationEmail}
                onChange={(e) => handleInputChange("organisationEmail", e.target.value)}
                data-testid="input-org-email"
              />
              <p className="text-xs text-muted-foreground">
                Use your school, university, or company email
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="rollNumber">Roll Number / Employee ID (Optional)</Label>
              <Input
                id="rollNumber"
                placeholder="e.g., 2024001"
                value={formData.rollNumber}
                onChange={(e) => handleInputChange("rollNumber", e.target.value)}
                data-testid="input-roll-number"
              />
            </div>

            <Button
              type="submit"
              className="w-full mt-6"
              disabled={isSubmitting}
              data-testid="button-complete-onboarding"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Setting up...
                </>
              ) : (
                <>
                  Complete Setup
                  <ArrowRight className="w-4 h-4 ml-2" />
                </>
              )}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
