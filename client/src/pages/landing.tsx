import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Link } from "wouter";
import { 
  Mic, 
  Users, 
  BarChart3, 
  Zap, 
  CheckCircle2, 
  ArrowRight,
  Sparkles,
  Radio,
  GraduationCap,
  Building2
} from "lucide-react";

export default function Landing() {
  return (
    <div className="min-h-screen bg-background">
      {/* Navigation */}
      <nav className="fixed top-0 left-0 right-0 z-50 glass-effect border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
                <Radio className="w-4 h-4 text-primary-foreground" />
              </div>
              <span className="font-semibold text-xl">PollFlow</span>
            </div>
            <div className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-features">Features</a>
              <a href="#how-it-works" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-how-it-works">How It Works</a>
              <a href="#roles" className="text-muted-foreground hover:text-foreground transition-colors" data-testid="link-roles">For You</a>
            </div>
            <div className="flex items-center gap-3">
              <Button variant="ghost" asChild data-testid="button-join-session">
                <Link href="/join">Join Session</Link>
              </Button>
              <Button asChild data-testid="button-get-started">
                <Link href="/auth">Get Started</Link>
              </Button>
            </div>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <Badge variant="secondary" className="px-4 py-1.5">
                <Sparkles className="w-3 h-3 mr-2" />
                AI-Powered Live Polling
              </Badge>
              <h1 className="text-5xl sm:text-6xl font-bold leading-tight">
                Turn Your Voice Into
                <span className="gradient-text"> Interactive Polls</span>
              </h1>
              <p className="text-xl text-muted-foreground leading-relaxed">
                PollFlow transforms live sessions into engaging experiences. Speak naturally, 
                and AI generates instant polls from your words. Perfect for educators, 
                trainers, and coaches.
              </p>
              <div className="flex flex-wrap gap-4">
                <Button size="lg" className="gap-2" asChild data-testid="button-hero-get-started">
                  <Link href="/auth">
                    Get Started Free
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" className="gap-2" asChild data-testid="button-hero-join">
                  <Link href="/join">Join a Session</Link>
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-4 pt-4">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  100% Free & Open Source
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  Runs Locally with Ollama
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <CheckCircle2 className="w-4 h-4 text-green-500" />
                  No API Keys Needed
                </div>
              </div>
            </div>
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-r from-primary/20 to-purple-500/20 rounded-3xl blur-3xl" />
              <Card className="relative p-8 space-y-6 shadow-xl">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                    <Mic className="w-6 h-6 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">Live Transcription</p>
                    <p className="text-sm text-muted-foreground">Speaking now...</p>
                  </div>
                  <div className="ml-auto flex gap-1">
                    <div className="w-1 h-4 bg-primary rounded-full animate-pulse" />
                    <div className="w-1 h-6 bg-primary rounded-full animate-pulse delay-75" />
                    <div className="w-1 h-3 bg-primary rounded-full animate-pulse delay-150" />
                    <div className="w-1 h-5 bg-primary rounded-full animate-pulse delay-200" />
                  </div>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground italic">
                    "The mitochondria is the powerhouse of the cell, responsible for producing ATP through cellular respiration..."
                  </p>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-medium text-sm">AI Generated Poll</p>
                    <Badge>New</Badge>
                  </div>
                  <Card className="p-4 space-y-3 border-primary/20 bg-primary/5">
                    <p className="font-medium">What is the primary function of mitochondria?</p>
                    <div className="space-y-2">
                      {["Protein synthesis", "ATP production", "Cell division", "Waste removal"].map((option, i) => (
                        <div key={i} className={`p-3 rounded-lg border ${i === 1 ? 'border-primary bg-primary/10' : 'border-border'} text-sm flex items-center gap-3`}>
                          <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${i === 1 ? 'border-primary bg-primary' : 'border-muted-foreground'}`}>
                            {i === 1 && <CheckCircle2 className="w-3 h-3 text-white" />}
                          </div>
                          {option}
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">Features</Badge>
            <h2 className="text-4xl font-bold mb-4">Everything You Need for Engaging Sessions</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Powerful tools designed to make your sessions interactive and data-driven
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Mic,
                title: "Real-Time Transcription",
                description: "Your voice is instantly converted to text using advanced AI, capturing every word for analysis and poll generation."
              },
              {
                icon: Sparkles,
                title: "AI-Generated Polls",
                description: "Smart AI analyzes your content and automatically creates relevant, engaging poll questions in real-time."
              },
              {
                icon: Users,
                title: "Live Participation",
                description: "Students join with a simple room code and participate in polls instantly, no app downloads required."
              },
              {
                icon: Zap,
                title: "Instant Results",
                description: "See poll responses in real-time with beautiful visualizations and engagement metrics."
              },
              {
                icon: BarChart3,
                title: "Detailed Analytics",
                description: "Track participation rates, accuracy trends, and student performance with comprehensive reports."
              },
              {
                icon: Building2,
                title: "Organisation Scoped",
                description: "All data is organized by institution, keeping sessions, students, and analytics cleanly separated."
              }
            ].map((feature, i) => (
              <Card key={i} className="p-6 hover-elevate cursor-default">
                <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{feature.title}</h3>
                <p className="text-muted-foreground">{feature.description}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">How It Works</Badge>
            <h2 className="text-4xl font-bold mb-4">Simple, Powerful, Effective</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Get started in minutes and transform your sessions immediately
            </p>
          </div>
          <div className="grid md:grid-cols-4 gap-8">
            {[
              { step: "01", title: "Create Session", description: "Set up your session with a name and poll preferences" },
              { step: "02", title: "Speak Naturally", description: "Start teaching or presenting while AI listens and transcribes" },
              { step: "03", title: "AI Generates Polls", description: "Smart polls are created automatically from your content" },
              { step: "04", title: "Students Respond", description: "Participants answer in real-time, building engagement" }
            ].map((item, i) => (
              <div key={i} className="relative">
                <div className="text-6xl font-bold text-primary/10 mb-4">{item.step}</div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-muted-foreground">{item.description}</p>
                {i < 3 && (
                  <div className="hidden md:block absolute top-8 -right-4 w-8 h-0.5 bg-border" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Role Split Section */}
      <section id="roles" className="py-20 px-4 sm:px-6 lg:px-8 bg-muted/30">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <Badge variant="outline" className="mb-4">For Everyone</Badge>
            <h2 className="text-4xl font-bold mb-4">Built for Hosts and Students</h2>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            <Card className="p-8 hover-elevate">
              <div className="w-14 h-14 rounded-xl bg-primary/10 flex items-center justify-center mb-6">
                <GraduationCap className="w-7 h-7 text-primary" />
              </div>
              <h3 className="text-2xl font-semibold mb-4">For Hosts</h3>
              <p className="text-muted-foreground mb-6">
                Educators, tutors, and trainers can create engaging live sessions with AI-powered polls, 
                real-time transcription, and detailed analytics to track student engagement.
              </p>
              <ul className="space-y-3 mb-8">
                {["Create unlimited sessions", "AI-generated poll questions", "Real-time analytics dashboard", "CSV participant import"].map((item, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button className="w-full gap-2" asChild data-testid="button-host-signup">
                <Link href="/auth">
                  Start Hosting
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </Card>
            <Card className="p-8 hover-elevate">
              <div className="w-14 h-14 rounded-xl bg-purple-100 flex items-center justify-center mb-6">
                <Users className="w-7 h-7 text-purple-600" />
              </div>
              <h3 className="text-2xl font-semibold mb-4">For Students</h3>
              <p className="text-muted-foreground mb-6">
                Join sessions instantly with a room code, participate in live polls, 
                view your performance stats, and compete on leaderboards.
              </p>
              <ul className="space-y-3 mb-8">
                {["Join with room code", "Answer polls in real-time", "Track your performance", "View session history"].map((item, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <Button variant="outline" className="w-full gap-2" asChild data-testid="button-student-join">
                <Link href="/join">
                  Join a Session
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </Button>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-bold mb-4">Ready to Transform Your Sessions?</h2>
          <p className="text-xl text-muted-foreground mb-8">
            Join thousands of educators who are making learning interactive with PollFlow
          </p>
          <Button size="lg" className="gap-2" asChild data-testid="button-cta-get-started">
            <Link href="/auth">
              Create Your First Session
              <ArrowRight className="w-4 h-4" />
            </Link>
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 px-4 sm:px-6 lg:px-8 border-t">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <Radio className="w-3 h-3 text-primary-foreground" />
            </div>
            <span className="font-medium">PollFlow</span>
          </div>
          <p className="text-sm text-muted-foreground">
            2026 PollFlow. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}
