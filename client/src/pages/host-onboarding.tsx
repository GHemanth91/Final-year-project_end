import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useLocation } from "wouter";
import { 
  Radio, 
  GraduationCap, 
  Users as UsersIcon, 
  Briefcase,
  ArrowRight,
  ArrowLeft,
  Loader2,
  CheckCircle2
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";

type HostCategory = "educator" | "tutor" | "trainer";

interface CategoryOption {
  id: HostCategory;
  title: string;
  description: string;
  icon: typeof GraduationCap;
}

const categories: CategoryOption[] = [
  {
    id: "educator",
    title: "Educator",
    description: "Teachers & Professors at educational institutions",
    icon: GraduationCap,
  },
  {
    id: "tutor",
    title: "Tutor / Coach",
    description: "Independent tutors, coaches, and mentors",
    icon: UsersIcon,
  },
  {
    id: "trainer",
    title: "Trainer",
    description: "Corporate trainers and facilitators",
    icon: Briefcase,
  },
];

export default function HostOnboarding() {
  const [step, setStep] = useState(1);
  const [selectedCategory, setSelectedCategory] = useState<HostCategory | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    subject: "",
    department: "",
    domain: "",
    organisationName: "",
    email: "",
  });
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const { refetch } = useAuth();

  const handleCategorySelect = (category: HostCategory) => {
    setSelectedCategory(category);
    setStep(2);
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/host/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          category: selectedCategory,
          ...formData,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to complete onboarding");
      }

      toast({
        title: "Welcome to PollFlow!",
        description: "Your host account has been set up successfully.",
      });
      
      await refetch();
      setLocation("/host");
    } catch {
      toast({
        title: "Something went wrong",
        description: "Please try again later.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderCategoryForm = () => {
    switch (selectedCategory) {
      case "educator":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                placeholder="Dr. Jane Smith"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                data-testid="input-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="subject">Subject Taught</Label>
              <Input
                id="subject"
                placeholder="Biology, Mathematics, etc."
                value={formData.subject}
                onChange={(e) => handleInputChange("subject", e.target.value)}
                data-testid="input-subject"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Input
                id="department"
                placeholder="Science Department"
                value={formData.department}
                onChange={(e) => handleInputChange("department", e.target.value)}
                data-testid="input-department"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organisationName">Institution Name</Label>
              <Input
                id="organisationName"
                placeholder="University of Excellence"
                value={formData.organisationName}
                onChange={(e) => handleInputChange("organisationName", e.target.value)}
                data-testid="input-organisation"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Institution Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="jane.smith@university.edu"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                data-testid="input-email"
              />
            </div>
          </>
        );
      case "tutor":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                placeholder="John Doe"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                data-testid="input-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="domain">Domain / Skill</Label>
              <Input
                id="domain"
                placeholder="SAT Prep, Music, Language, etc."
                value={formData.domain}
                onChange={(e) => handleInputChange("domain", e.target.value)}
                data-testid="input-domain"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organisationName">Academy / Organisation</Label>
              <Input
                id="organisationName"
                placeholder="Your tutoring academy name"
                value={formData.organisationName}
                onChange={(e) => handleInputChange("organisationName", e.target.value)}
                data-testid="input-organisation"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="john@academy.com"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                data-testid="input-email"
              />
            </div>
          </>
        );
      case "trainer":
        return (
          <>
            <div className="space-y-2">
              <Label htmlFor="name">Full Name</Label>
              <Input
                id="name"
                placeholder="Sarah Johnson"
                value={formData.name}
                onChange={(e) => handleInputChange("name", e.target.value)}
                data-testid="input-name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="domain">Training Domain</Label>
              <Input
                id="domain"
                placeholder="Leadership, Sales, Technical, etc."
                value={formData.domain}
                onChange={(e) => handleInputChange("domain", e.target.value)}
                data-testid="input-domain"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="organisationName">Company / Organisation</Label>
              <Input
                id="organisationName"
                placeholder="Your company name"
                value={formData.organisationName}
                onChange={(e) => handleInputChange("organisationName", e.target.value)}
                data-testid="input-organisation"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Work Email</Label>
              <Input
                id="email"
                type="email"
                placeholder="sarah@company.com"
                value={formData.email}
                onChange={(e) => handleInputChange("email", e.target.value)}
                data-testid="input-email"
              />
            </div>
          </>
        );
      default:
        return null;
    }
  };

  const handleBack = () => {
    if (step === 2) {
      setStep(1);
      setSelectedCategory(null);
    } else {
      setLocation("/onboarding");
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <Button
          variant="ghost"
          size="sm"
          onClick={handleBack}
          className="mb-4"
          data-testid="button-back"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          {step === 2 ? "Back to Categories" : "Back"}
        </Button>
        <div className="text-center mb-8">
          <div className="flex items-center justify-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
              <Radio className="w-6 h-6 text-primary-foreground" />
            </div>
          </div>
          <h1 className="text-3xl font-bold mb-2">Host Setup</h1>
          <p className="text-muted-foreground">
            {step === 1
              ? "What best describes you?"
              : "Complete your profile"}
          </p>
        </div>

        {/* Progress indicator */}
        <div className="flex items-center justify-center gap-2 mb-8">
          <div className={`w-3 h-3 rounded-full ${step >= 1 ? 'bg-primary' : 'bg-muted'}`} />
          <div className="w-16 h-0.5 bg-muted">
            <div className={`h-full bg-primary transition-all ${step >= 2 ? 'w-full' : 'w-0'}`} />
          </div>
          <div className={`w-3 h-3 rounded-full ${step >= 2 ? 'bg-primary' : 'bg-muted'}`} />
        </div>

        {step === 1 ? (
          <div className="grid gap-4">
            {categories.map((category) => (
              <Card
                key={category.id}
                className={`p-6 cursor-pointer hover-elevate transition-all ${
                  selectedCategory === category.id ? 'ring-2 ring-primary' : ''
                }`}
                onClick={() => handleCategorySelect(category.id)}
                data-testid={`card-category-${category.id}`}
              >
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <category.icon className="w-7 h-7 text-primary" />
                  </div>
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg">{category.title}</h3>
                    <p className="text-muted-foreground text-sm">{category.description}</p>
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground" />
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="p-8">
            <div className="flex items-center gap-3 mb-6 pb-6 border-b">
              {selectedCategory && (
                <>
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
                    {selectedCategory === "educator" && <GraduationCap className="w-5 h-5 text-primary" />}
                    {selectedCategory === "tutor" && <UsersIcon className="w-5 h-5 text-primary" />}
                    {selectedCategory === "trainer" && <Briefcase className="w-5 h-5 text-primary" />}
                  </div>
                  <div>
                    <p className="font-medium capitalize">{selectedCategory}</p>
                    <button
                      className="text-sm text-primary hover:underline"
                      onClick={() => setStep(1)}
                      data-testid="button-change-category"
                    >
                      Change category
                    </button>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-green-500 ml-auto" />
                </>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {renderCategoryForm()}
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
        )}
      </div>
    </div>
  );
}
