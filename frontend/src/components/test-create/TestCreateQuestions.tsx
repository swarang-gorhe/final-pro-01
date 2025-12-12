import { useState, useEffect } from "react";
import { useTestStore, MCQQuestion, CodingQuestion } from "@/store/testStore";
import { apiClient } from "@/lib/api";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Search, Plus, X, Check } from "lucide-react";

export function TestCreateQuestions() {
  const {
    testCreation,
    addMCQQuestion,
    removeMCQQuestion,
    addCodingQuestion,
    removeCodingQuestion,
  } = useTestStore();
  const [mcqSearch, setMcqSearch] = useState("");
  const [codingSearch, setCodingSearch] = useState("");

  const selectedMCQIds = testCreation.selectedMCQs || [];
  const selectedCodingIds = testCreation.selectedCoding || [];

  const [bankMCQs, setBankMCQs] = useState<MCQQuestion[]>([]);
  const [bankCoding, setBankCoding] = useState<CodingQuestion[]>([]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        console.log("🔍 Fetching MCQs and Coding questions...");
        // Fetch MCQ bank via filter endpoint (no filters = all)
        const mcqResp: any = await apiClient.filterMCQs({}).catch((e) => {
          console.error("MCQ fetch error:", e);
          return null;
        });
        console.log("📥 MCQ Response:", mcqResp);
        
        const codingResp: any = await apiClient.filterCodingQuestions({}).catch((e) => {
          console.error("Coding fetch error:", e);
          return null;
        });
        console.log("📥 Coding Response:", codingResp);

        if (mounted) {
          const mcqs = Array.isArray(mcqResp?.data || mcqResp) ? (mcqResp.data || mcqResp) : [];
          const codings = Array.isArray(codingResp?.data || codingResp) ? (codingResp.data || codingResp) : [];
          console.log("📊 Parsed MCQs count:", mcqs.length, "Codings count:", codings.length);

          // Normalize shapes for the component (id, question/title, tags, points, difficulty, language)
          setBankMCQs(
            mcqs.map((q: any, idx: number) => ({
              id: q.question_id || q.id || `mcq-${idx}`,
              question: q.question_text || q.question || q.text || '',
              tags: q.tags || [],
              points: q.marks || q.points || 0,
              difficulty: q.difficulty || q.difficulty_level || 'easy',
            }))
          );

          setBankCoding(
            codings.map((q: any, idx: number) => ({
              id: q.question_id || q.id || `coding-${idx}`,
              title: q.title || q.problem_statement || q.name || '',
              description: q.description || q.problem_statement || '',
              tags: q.tags || q.label || [],
              points: q.marks || q.points || 0,
              difficulty: q.difficulty || 'easy',
              language: q.language || 'javascript',
              starterCode: q.starter_code || q.starterCode || '',
              testCases: q.test_cases || q.testCases || [],
            }))
          );
        }
      } catch (e) {
        console.error("TestCreateQuestions error:", e);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const filteredMCQs = bankMCQs.filter(
    (q) =>
      q.question.toLowerCase().includes(mcqSearch.toLowerCase()) ||
      (q.tags || []).some((t) => t.toLowerCase().includes(mcqSearch.toLowerCase()))
  );

  const filteredCoding = bankCoding.filter(
    (q) =>
      q.title.toLowerCase().includes(codingSearch.toLowerCase()) ||
      (q.tags || []).some((t) => t.toLowerCase().includes(codingSearch.toLowerCase()))
  );

  const toggleMCQ = (question: MCQQuestion) => {
    const qid = question.id || (question as any).question_id;
    console.log('toggleMCQ called with:', { qid, selectedMCQIds, isSelected: selectedMCQIds.includes(qid) });
    if (selectedMCQIds.includes(qid)) {
      console.log('Removing MCQ:', qid);
      removeMCQQuestion(qid);
    } else {
      console.log('Adding MCQ:', qid);
      addMCQQuestion(qid);
    }
  };

  const toggleCoding = (question: CodingQuestion) => {
    const qid = question.id || (question as any).question_id;
    console.log('toggleCoding called with:', { qid, selectedCodingIds, isSelected: selectedCodingIds.includes(qid) });
    if (selectedCodingIds.includes(qid)) {
      console.log('Removing Coding:', qid);
      removeCodingQuestion(qid);
    } else {
      console.log('Adding Coding:', qid);
      addCodingQuestion(qid);
    }
  };

  // Compute total points from selected IDs using bank lists
  const totalPoints = [
    ...selectedMCQIds.map((id) => bankMCQs.find((b) => b.id === id)?.points || 0),
    ...selectedCodingIds.map((id) => bankCoding.find((b) => b.id === id)?.points || 0),
  ].reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-3">
      {/* Summary - Compact */}
      <div className="flex items-center gap-4 rounded-lg bg-accent/50 p-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Selected:</span>
          <span className="text-sm font-semibold">
            {testCreation.selectedMCQs.length} MCQs, {testCreation.selectedCoding.length} Coding
          </span>
        </div>
        <div className="h-4 w-px bg-border" />
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Points:</span>
          <span className="text-sm font-semibold">{totalPoints}</span>
        </div>
        <div className="flex-1" />
        <div className="text-xs text-muted-foreground">
          {bankMCQs.length} MCQs | {bankCoding.length} Coding available
        </div>
      </div>

      <Tabs defaultValue="mcq" className="space-y-2">
        <TabsList className="h-9">
          <TabsTrigger value="mcq" className="text-xs px-3">
            MCQ ({testCreation.selectedMCQs.length})
          </TabsTrigger>
          <TabsTrigger value="coding" className="text-xs px-3">
            Coding ({testCreation.selectedCoding.length})
          </TabsTrigger>
        </TabsList>

        <TabsContent value="mcq" className="mt-2">
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">MCQ Question Bank</CardTitle>
                <span className="text-xs text-muted-foreground">{filteredMCQs.length} questions</span>
              </div>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search MCQ questions..."
                  value={mcqSearch}
                  onChange={(e) => setMcqSearch(e.target.value)}
                  className="pl-10 h-8 text-sm"
                />
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="max-h-[300px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead className="w-10 py-2"></TableHead>
                    <TableHead className="py-2">Question</TableHead>
                    <TableHead className="py-2 w-20">Difficulty</TableHead>
                    <TableHead className="py-2 w-24">Tags</TableHead>
                    <TableHead className="py-2 w-16">Points</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMCQs.map((q) => {
                    const isSelected = selectedMCQIds.includes(q.id);
                    return (
                      <TableRow
                        key={q.id}
                        className={`text-xs ${isSelected ? "bg-accent/50" : "cursor-pointer hover:bg-muted/50"}`}
                        onClick={() => toggleMCQ(q)}
                      >
                        <TableCell className="py-1.5">
                          <Button
                            variant={isSelected ? "default" : "outline"}
                            size="icon"
                            className="h-6 w-6"
                          >
                            {isSelected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          </Button>
                        </TableCell>
                        <TableCell className="max-w-xs py-1.5">
                          <p className="truncate text-xs">{q.question}</p>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <Badge variant={q.difficulty} className="text-[10px] px-1.5 py-0">{q.difficulty}</Badge>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <div className="flex gap-0.5 flex-wrap">
                            {q.tags.slice(0, 2).map((tag) => (
                              <Badge key={tag} variant="outline" className="text-[10px] px-1 py-0">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="py-1.5">{q.points}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="coding" className="mt-2">
          <Card>
            <CardHeader className="pb-2 pt-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Coding Question Bank</CardTitle>
                <span className="text-xs text-muted-foreground">{filteredCoding.length} questions</span>
              </div>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search coding questions..."
                  value={codingSearch}
                  onChange={(e) => setCodingSearch(e.target.value)}
                  className="pl-10 h-8 text-sm"
                />
              </div>
            </CardHeader>
            <CardContent className="px-4 pb-3">
              <div className="max-h-[300px] overflow-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow className="text-xs">
                    <TableHead className="w-10 py-2"></TableHead>
                    <TableHead className="py-2">Title</TableHead>
                    <TableHead className="py-2 w-20">Difficulty</TableHead>
                    <TableHead className="py-2 w-24">Tags</TableHead>
                    <TableHead className="py-2 w-16">Points</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredCoding.map((q) => {
                    const isSelected = selectedCodingIds.includes(q.id);
                    return (
                      <TableRow
                        key={q.id}
                        className={`text-xs ${isSelected ? "bg-accent/50" : "cursor-pointer hover:bg-muted/50"}`}
                        onClick={() => toggleCoding(q)}
                      >
                        <TableCell className="py-1.5">
                          <Button
                            variant={isSelected ? "default" : "outline"}
                            size="icon"
                            className="h-6 w-6"
                          >
                            {isSelected ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                          </Button>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <p className="font-medium text-xs">{q.title}</p>
                          <p className="text-[10px] text-muted-foreground truncate max-w-[200px]">
                            {q.description.slice(0, 50)}...
                          </p>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <Badge variant={q.difficulty} className="text-[10px] px-1.5 py-0">{q.difficulty}</Badge>
                        </TableCell>
                        <TableCell className="py-1.5">
                          <div className="flex gap-0.5 flex-wrap">
                            {(q.tags || []).slice(0, 2).map((tag) => (
                              <Badge key={tag} variant="outline" className="text-[10px] px-1 py-0">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell className="py-1.5">{q.points}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Selected Questions Summary - Compact */}
      {(testCreation.selectedMCQs.length > 0 || testCreation.selectedCoding.length > 0) && (
        <Card>
          <CardHeader className="py-2 px-4">
            <CardTitle className="text-sm">Selected ({selectedMCQIds.length + selectedCodingIds.length})</CardTitle>
          </CardHeader>
          <CardContent className="px-4 pb-3">
            <div className="flex flex-wrap gap-1 max-h-[80px] overflow-auto">
              {selectedMCQIds.map((id) => {
                const q = bankMCQs.find((b) => b.id === id);
                return (
                  <Badge key={id} variant="secondary" className="gap-0.5 py-0.5 text-[10px]">
                    {q ? (q.question || '').slice(0, 20) : id}...
                    <button onClick={(e) => { e.stopPropagation(); removeMCQQuestion(id); }} className="ml-0.5 hover:text-destructive">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </Badge>
                );
              })}
              {selectedCodingIds.map((id) => {
                const q = bankCoding.find((b) => b.id === id);
                return (
                  <Badge key={id} variant="secondary" className="gap-0.5 py-0.5 text-[10px]">
                    {q?.title?.slice(0, 20) || id}...
                    <button onClick={(e) => { e.stopPropagation(); removeCodingQuestion(id); }} className="ml-0.5 hover:text-destructive">
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </Badge>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
