import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Loader2, Sparkles, Copy, CheckCircle2, LogOut, User, FileDown, Shield, Eye, X } from "lucide-react";
import { Session } from "@supabase/supabase-js";
import { useAdmin } from "@/hooks/useAdmin";
import { format } from "date-fns";

const Index = () => {
  const [latexCode, setLatexCode] = useState("");
  const [jobDescription, setJobDescription] = useState("");
  const [optimizedResume, setOptimizedResume] = useState("");
  const [atsScore, setAtsScore] = useState<number>(0);
  const [keywordsAdded, setKeywordsAdded] = useState<string[]>([]);
  const [changes, setChanges] = useState("");
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isCompiling, setIsCompiling] = useState(false);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [credits, setCredits] = useState<any>(null);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const navigate = useNavigate();
  const { isAdmin } = useAdmin();

  useEffect(() => {
    // Set up auth state listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        if (session?.user) {
          fetchCredits(session.user.id);
        }
      }
    );

    // Check for existing session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      if (session?.user) {
        fetchCredits(session.user.id);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const fetchCredits = async (userId: string) => {
    try {
      const { data, error } = await supabase
        .from("credits")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle();

      if (error) throw error;
      setCredits(data);
    } catch (error) {
      console.error("Error fetching credits:", error);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    toast.success("Signed out successfully");
    navigate("/auth");
  };

  const handleOptimize = async () => {
    if (!latexCode.trim() || !jobDescription.trim()) {
      toast.error("Please provide both LaTeX code and job description");
      return;
    }

    if (!session) {
      toast.error("Please sign in to optimize resumes");
      navigate('/auth');
      return;
    }

    if (!credits || credits.credits_available <= 0) {
      toast.error("You need credits to optimize resumes. Please purchase more credits.");
      return;
    }

    setIsOptimizing(true);
    try {
      // SDK automatically handles auth headers from current session
      const { data, error } = await supabase.functions.invoke('optimize-resume', {
        body: { latexCode, jobDescription }
      });

      if (error) {
        console.error("Function invoke error:", error);
        throw error;
      }

      if (data.error) {
        throw new Error(data.error);
      }

      setOptimizedResume(data.optimizedResume);
      setAtsScore(data.atsScore || 0);
      setKeywordsAdded(data.keywordsAdded || []);
      setChanges(data.changes || '');
      setCredits({ ...credits, credits_available: data.credits_available });
      toast.success(`Resume optimized! ATS Score: ${data.atsScore}%. You have ${data.credits_available} credits remaining.`);
    } catch (error: any) {
      console.error("Optimization error:", error);
      
      if (error.message?.includes('Authentication') || error.message?.includes('sign in')) {
        toast.error("Authentication error. Please sign out and sign in again.");
      } else {
        toast.error(error.message || "Failed to optimize resume");
      }
    } finally {
      setIsOptimizing(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(optimizedResume);
    setCopied(true);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  const generateFilename = () => {
    const now = new Date();
    return `res-${format(now, 'yyyy-MM-dd-HH-mm-ss')}.pdf`;
  };

  const compilePdf = async (latex: string): Promise<Blob | null> => {
    const { data, error } = await supabase.functions.invoke('compile-latex', {
      body: { latexCode: latex }
    });

    if (error) throw error;
    if (data.error) throw new Error(data.error);

    const binaryString = atob(data.pdf);
    const bytes = new Uint8Array(binaryString.length);
    for (let i = 0; i < binaryString.length; i++) {
      bytes[i] = binaryString.charCodeAt(i);
    }
    return new Blob([bytes], { type: 'application/pdf' });
  };

  const handleDownloadPdf = async (latex: string) => {
    if (!latex) {
      toast.error("No LaTeX code to compile");
      return;
    }

    setIsCompiling(true);
    try {
      const blob = await compilePdf(latex);
      if (!blob) return;
      
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = generateFilename();
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("PDF downloaded successfully!");
    } catch (error: any) {
      console.error("PDF compilation error:", error);
      toast.error(error.message || "Failed to compile PDF. Please check your LaTeX code.");
    } finally {
      setIsCompiling(false);
    }
  };

  const handlePreviewPdf = async (latex: string) => {
    if (!latex) {
      toast.error("No LaTeX code to compile");
      return;
    }

    setIsPreviewing(true);
    try {
      const blob = await compilePdf(latex);
      if (!blob) return;
      
      // Clean up previous URL if exists
      if (previewPdfUrl) {
        URL.revokeObjectURL(previewPdfUrl);
      }
      
      const url = URL.createObjectURL(blob);
      setPreviewPdfUrl(url);
      setPreviewOpen(true);
    } catch (error: any) {
      console.error("PDF preview error:", error);
      toast.error(error.message || "Failed to compile PDF. Please check your LaTeX code.");
    } finally {
      setIsPreviewing(false);
    }
  };

  const handleClosePreview = () => {
    setPreviewOpen(false);
    if (previewPdfUrl) {
      URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(null);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-secondary/30 to-background">
      {/* Header */}
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-accent" />
            <h1 className="text-2xl font-bold text-foreground">contentify</h1>
          </div>
          <div className="flex items-center gap-2">
            {session ? (
              <>
                {credits && (
                  <span className="text-sm font-semibold text-primary px-3 py-1 bg-primary/10 rounded-full">
                    {credits.credits_available} credits
                  </span>
                )}
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <User className="h-4 w-4" />
                  <span>{session.user.email}</span>
                </div>
                {isAdmin && (
                  <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>
                    <Shield className="h-4 w-4 mr-2" />
                    Admin
                  </Button>
                )}
                <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
                  Dashboard
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate('/profile')}>
                  Profile
                </Button>
                <Button variant="outline" size="sm" onClick={handleSignOut}>
                  <LogOut className="h-4 w-4 mr-2" />
                  Sign Out
                </Button>
              </>
            ) : (
              <Button variant="outline" size="sm" onClick={() => navigate("/auth")}>
                Sign In
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="container mx-auto px-4 py-16 text-center">
        <div className="max-w-3xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-1000">
          <h2 className="text-5xl md:text-6xl font-bold text-foreground leading-tight">
            Optimize Your Resume
            <span className="block mt-2 bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Land Your Dream Job
            </span>
          </h2>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            AI-powered resume optimization tailored to any job description. Get past ATS systems and impress recruiters instantly.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <section className="container mx-auto px-4 pb-20">
        <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-6">
          {/* Input Cards */}
          <Card className="shadow-card border-border/50 hover:shadow-elegant transition-all duration-300">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <span className="text-2xl">📄</span>
                    LaTeX Resume Code
                  </CardTitle>
                  <CardDescription>
                    Paste your resume LaTeX code here
                  </CardDescription>
                </div>
                {latexCode && (
                  <div className="flex gap-2">
                    <Button
                      onClick={() => handlePreviewPdf(latexCode)}
                      disabled={isPreviewing || isCompiling}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {isPreviewing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Eye className="h-4 w-4" />
                          Preview
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => handleDownloadPdf(latexCode)}
                      disabled={isCompiling || isPreviewing}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {isCompiling ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <FileDown className="h-4 w-4" />
                          PDF
                        </>
                      )}
                    </Button>
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="\documentclass[a4paper,12pt]{article}&#10;\usepackage{url}&#10;..."
                value={latexCode}
                onChange={(e) => setLatexCode(e.target.value)}
                className="min-h-[300px] font-mono text-sm"
              />
            </CardContent>
          </Card>

          <Card className="shadow-card border-border/50 hover:shadow-elegant transition-all duration-300">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <span className="text-2xl">💼</span>
                Job Description
              </CardTitle>
              <CardDescription>
                Paste the job description you're applying for
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea
                placeholder="We are looking for a Software Engineer with experience in..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                className="min-h-[300px]"
              />
            </CardContent>
          </Card>
        </div>

        {/* Optimize Button */}
        <div className="max-w-6xl mx-auto mt-8 text-center">
          <Button
            onClick={handleOptimize}
            disabled={isOptimizing}
            size="lg"
            className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-opacity text-lg px-8 py-6 shadow-elegant"
          >
            {isOptimizing ? (
              <>
                <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                Optimizing with AI...
              </>
            ) : (
              <>
                <Sparkles className="mr-2 h-5 w-5" />
                Optimize Resume
              </>
            )}
          </Button>
        </div>

        {/* Results */}
        {optimizedResume && (
          <div className="max-w-6xl mx-auto mt-12 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* ATS Score and Summary */}
            <div className="grid md:grid-cols-3 gap-4">
              <Card className="shadow-card border-accent/30">
                <CardHeader className="pb-3">
                  <CardDescription>ATS Match Score</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="text-4xl font-bold text-accent">{atsScore}%</div>
                </CardContent>
              </Card>
              
              <Card className="shadow-card border-primary/30 md:col-span-2">
                <CardHeader className="pb-3">
                  <CardDescription>Keywords Added</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {keywordsAdded.length > 0 ? (
                      keywordsAdded.map((keyword, index) => (
                        <span
                          key={index}
                          className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20"
                        >
                          {keyword}
                        </span>
                      ))
                    ) : (
                      <span className="text-sm text-muted-foreground">No new keywords added</span>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Changes Summary */}
            {changes && (
              <Card className="shadow-card">
                <CardHeader>
                  <CardTitle className="text-lg">Optimization Summary</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-sm text-muted-foreground">{changes}</p>
                </CardContent>
              </Card>
            )}

            {/* Optimized Resume */}
            <Card className="shadow-elegant border-accent/30">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <CheckCircle2 className="h-6 w-6 text-accent" />
                      Optimized LaTeX Code
                    </CardTitle>
                    <CardDescription>
                      Your resume has been optimized for the job description
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      onClick={() => handlePreviewPdf(optimizedResume)}
                      disabled={isPreviewing || isCompiling}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {isPreviewing ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <>
                          <Eye className="h-4 w-4" />
                          Preview
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={() => handleDownloadPdf(optimizedResume)}
                      disabled={isCompiling || isPreviewing}
                      variant="default"
                      size="sm"
                      className="gap-2"
                    >
                      {isCompiling ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Compiling...
                        </>
                      ) : (
                        <>
                          <FileDown className="h-4 w-4" />
                          Download PDF
                        </>
                      )}
                    </Button>
                    <Button
                      onClick={handleCopy}
                      variant="outline"
                      size="sm"
                      className="gap-2"
                    >
                      {copied ? (
                        <>
                          <CheckCircle2 className="h-4 w-4" />
                          Copied!
                        </>
                      ) : (
                        <>
                          <Copy className="h-4 w-4" />
                          Copy
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                <Textarea
                  value={optimizedResume}
                  readOnly
                  className="min-h-[400px] font-mono text-sm"
                />
              </CardContent>
            </Card>
          </div>
        )}
      </section>

      {/* PDF Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={handleClosePreview}>
        <DialogContent className="max-w-4xl h-[90vh] p-0">
          <DialogHeader className="p-4 border-b flex flex-row items-center justify-between">
            <DialogTitle>PDF Preview</DialogTitle>
            <div className="flex gap-2">
              {previewPdfUrl && (
                <Button
                  onClick={() => {
                    const link = document.createElement('a');
                    link.href = previewPdfUrl;
                    link.download = generateFilename();
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    toast.success("PDF downloaded!");
                  }}
                  size="sm"
                  className="gap-2"
                >
                  <FileDown className="h-4 w-4" />
                  Download
                </Button>
              )}
            </div>
          </DialogHeader>
          <div className="flex-1 h-full">
            {previewPdfUrl && (
              <iframe
                src={previewPdfUrl}
                className="w-full h-[calc(90vh-80px)]"
                title="PDF Preview"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Footer */}
      <footer className="border-t border-border/50 py-8 mt-20">
        <div className="container mx-auto px-4 text-center text-muted-foreground">
          <p>© 2026 contentify.in</p>
        </div>
      </footer>
    </div>
  );
};

export default Index;
