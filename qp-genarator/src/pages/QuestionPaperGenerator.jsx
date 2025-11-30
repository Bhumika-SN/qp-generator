import React, { useState } from "react";
import { Plus, Trash2, Download, FileText, Settings, AlertCircle } from "lucide-react";

const QuestionPaperGenerator = () => {
  const [paperType, setPaperType] = useState("50");
  const [modules, setModules] = useState([]);
  const [paperConfig, setPaperConfig] = useState({
    courseCode: "",
    courseName: "",
    semester: "",
    duration: "03",
    department: "",
  });

  const [currentStep, setCurrentStep] = useState("config"); // config, modules, preview
  const [paperPreview, setPaperPreview] = useState("");
  const [pdfData, setPdfData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [apiUrl, setApiUrl] = useState("http://localhost:8000");

  const initializeModules = () => {
    const numModules = paperType === "50" ? 3 : 5;
    const newModules = [];

    for (let i = 0; i < numModules; i++) {
      newModules.push({
        id: i + 1,
        name: `Module-${i + 1}`,
        markScheme: paperType === "50" ? "7+7+6" : "10+10",
        questions: [],
      });
    }

    setModules(newModules);
    setCurrentStep("modules");
  };

  const addQuestion = (moduleIndex) => {
    const newModules = [...modules];
    const marks = newModules[moduleIndex].markScheme.split("+").map((m) => parseInt(m))[0] || 10;

    newModules[moduleIndex].questions.push({
      id: Date.now(),
      text: "",
      marks: marks,
      bloomLevel: "L2",
      courseOutcome: "CO1",
      isSubQuestion: false,
      parentIndex: null,
    });
    setModules(newModules);
  };

  const updateQuestion = (moduleIndex, questionIndex, field, value) => {
    const newModules = [...modules];
    newModules[moduleIndex].questions[questionIndex][field] = value;
    setModules(newModules);
  };

  const deleteQuestion = (moduleIndex, questionIndex) => {
    const newModules = [...modules];
    newModules[moduleIndex].questions.splice(questionIndex, 1);
    setModules(newModules);
  };

  const updateMarkScheme = (moduleIndex, scheme) => {
    const newModules = [...modules];
    newModules[moduleIndex].markScheme = scheme;

    // update existing question marks to follow scheme pattern
    const marks = scheme.split("+").map((m) => parseInt(m));
    newModules[moduleIndex].questions.forEach((q, idx) => {
      q.marks = marks[idx % marks.length];
    });

    setModules(newModules);
  };

  const validatePaper = () => {
    setError("");

    if (!paperConfig.courseCode || !paperConfig.courseName || !paperConfig.semester) {
      setError("Please fill all required configuration fields");
      return false;
    }

    for (let i = 0; i < modules.length; i++) {
      const module = modules[i];
      const marks = module.markScheme.split("+").map((m) => parseInt(m));
      const requiredQuestions = marks.length * 2; // need two OR groups

      if (module.questions.length < requiredQuestions) {
        setError(
          `Module ${i + 1}: Need at least ${requiredQuestions} questions for ${
            module.markScheme
          } mark scheme (have ${module.questions.length})`
        );
        return false;
      }

      for (let j = 0; j < module.questions.length; j++) {
        if (!module.questions[j].text || !module.questions[j].text.trim()) {
          setError(`Module ${i + 1}, Question ${j + 1}: Question text is empty`);
          return false;
        }
      }
    }

    return true;
  };

  const generatePDF = async () => {
    if (!validatePaper()) return;

    setLoading(true);
    setError("");

    try {
      const payload = { paperType, paperConfig, modules };
      const resp = await fetch(`${apiUrl}/api/paper/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!resp.ok) {
        const err = await resp.json().catch(() => null);
        throw new Error((err && err.detail) || `HTTP error ${resp.status}`);
      }

      const data = await resp.json();
      // expect { text, pdf (base64), filename }
      setPaperPreview(data.text || "");
      if (data.pdf)
        setPdfData({ base64: data.pdf, filename: data.filename || `${paperConfig.courseCode}_paper.pdf` });
      setCurrentStep("preview");
    } catch (err) {
      setError("Failed to generate paper: " + (err.message || err));
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = () => {
    if (!pdfData) return;

    try {
      const byteCharacters = atob(pdfData.base64);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = pdfData.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError("Failed to download PDF: " + err.message);
    }
  };

  const randomizeQuestions = (moduleIndex) => {
    const module = modules[moduleIndex];
    if (!module || module.questions.length < 4) {
      setError("Please add at least 4 questions to randomize");
      return;
    }

    const shuffled = [...module.questions].sort(() => Math.random() - 0.5);
    const newModules = [...modules];
    newModules[moduleIndex].questions = shuffled;
    setModules(newModules);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 text-slate-100">
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob"></div>
        <div className="absolute -bottom-8 left-20 w-96 h-96 bg-indigo-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 w-96 h-96 bg-cyan-500 rounded-full mix-blend-multiply filter blur-3xl opacity-10 animate-blob animation-delay-4000"></div>
      </div>

      <div className="relative z-10 w-full mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between gap-6 mb-4">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-lg shadow-lg">
                <FileText className="w-8 h-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold text-white">Question Paper Generator</h1>
                <p className="text-slate-300 mt-1">Create professional question papers effortlessly</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <label className="text-xs text-slate-300">API URL</label>
              <input
                type="text"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                className="block w-72 px-3 py-2 text-sm bg-slate-800/40 border border-slate-600 rounded-md text-white placeholder-slate-400"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-red-900/60 border border-red-800 rounded-lg p-4 mb-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-400 mt-0.5 shrink-0" />
            <div className="flex-1">
              <h3 className="font-semibold text-red-200">Error</h3>
              <p className="text-red-200 text-sm">{error}</p>
            </div>
            <button onClick={() => setError("")} className="text-red-300 hover:text-red-100">
              ×
            </button>
          </div>
        )}

        {/* Config */}
        {currentStep === "config" && (
          <div className="bg-slate-800/60 backdrop-blur-xl rounded-2xl shadow p-6 border border-slate-700/50 mb-6">
            <h2 className="text-2xl font-bold text-white mb-2">Paper Configuration</h2>
            <div className="h-1 w-24 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full mb-6"></div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Paper Type</label>
                <select
                  value={paperType}
                  onChange={(e) => setPaperType(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none"
                >
                  <option value="50">50 Marks (3 Modules)</option>
                  <option value="100">100 Marks (5 Modules)</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Course Code</label>
                <input
                  type="text"
                  value={paperConfig.courseCode}
                  onChange={(e) => setPaperConfig({ ...paperConfig, courseCode: e.target.value })}
                  placeholder="e.g., 21CS61"
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Course Name</label>
                <input
                  type="text"
                  value={paperConfig.courseName}
                  onChange={(e) => setPaperConfig({ ...paperConfig, courseName: e.target.value })}
                  placeholder="e.g., Software Engineering"
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Semester</label>
                <input
                  type="text"
                  value={paperConfig.semester}
                  onChange={(e) => setPaperConfig({ ...paperConfig, semester: e.target.value })}
                  placeholder="e.g., SIXTH"
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Department</label>
                <input
                  type="text"
                  value={paperConfig.department}
                  onChange={(e) => setPaperConfig({ ...paperConfig, department: e.target.value })}
                  placeholder="e.g., Computer Science"
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-300 mb-1">Duration (Hours)</label>
                <input
                  type="text"
                  value={paperConfig.duration}
                  onChange={(e) => setPaperConfig({ ...paperConfig, duration: e.target.value })}
                  className="w-full px-4 py-3 bg-slate-700/40 border border-slate-600 rounded-lg text-white placeholder-slate-400"
                />
              </div>
            </div>

            <div className="mt-6">
              <button
                onClick={initializeModules}
                className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white py-3 rounded-lg font-semibold shadow"
              >
                Continue to Add Questions
              </button>
            </div>
          </div>
        )}

        {/* Modules */}
        {currentStep === "modules" && (
          <div className="space-y-8">
            {modules.map((module, moduleIndex) => (
              <div
                key={module.id}
                className="bg-slate-800/60 backdrop-blur-xl rounded-2xl shadow p-6 border border-slate-700/50"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 flex items-center justify-center text-white font-semibold">
                      {moduleIndex + 1}
                    </div>
                    <h3 className="text-xl font-bold text-white">{module.name}</h3>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="text-sm text-slate-300">Mark Scheme</label>
                    <select
                      value={module.markScheme}
                      onChange={(e) => updateMarkScheme(moduleIndex, e.target.value)}
                      className="px-3 py-2 bg-slate-700/40 border border-slate-600 rounded-md text-white"
                    >
                      <option value="7+7+6">7+7+6 (3 questions)</option>
                      <option value="10+10">10+10 (2 questions)</option>
                      <option value="10">10 (1 question)</option>
                    </select>
                  </div>
                </div>

                <div className="bg-slate-700/30 border border-slate-600 rounded-lg p-3 mb-4 text-slate-300">
                  <p className="text-sm">
                    <strong>Required:</strong> {module.markScheme.split("+").length * 2} questions (Current:{" "}
                    {module.questions.length})
                  </p>
                </div>

                <div className="space-y-4 mb-4">
                  {module.questions.length === 0 ? (
                    <div className="text-center py-6 text-slate-400">No questions added yet.</div>
                  ) : (
                    module.questions.map((question, qIndex) => (
                      <div
                        key={question.id}
                        className="bg-slate-700/30 rounded-xl p-5 border border-slate-600/50"
                      >
                        <div className="flex items-start gap-4">
                          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 text-white font-semibold shrink-0 mt-1">
                            {qIndex + 1}
                          </span>
                          <div className="flex-1 space-y-3">
                            <textarea
                              value={question.text}
                              onChange={(e) => updateQuestion(moduleIndex, qIndex, "text", e.target.value)}
                              placeholder="Enter question text..."
                              className="w-full px-4 py-3 bg-slate-800/50 border border-slate-600 rounded-lg text-white placeholder-slate-400 focus:outline-none resize-none"
                              rows={3}
                            />

                            <div className="grid grid-cols-3 gap-3">
                              <div>
                                <label className="block text-xs text-slate-300 mb-1">Marks</label>
                                <input
                                  type="number"
                                  value={question.marks}
                                  onChange={(e) =>
                                    updateQuestion(moduleIndex, qIndex, "marks", parseInt(e.target.value))
                                  }
                                  className="w-full px-3 py-2 bg-slate-800/50 border border-slate-600 rounded-md text-white"
                                />
                              </div>

                              <div>
                                <label className="block text-xs text-slate-300 mb-1">Bloom's Level</label>
                                <select
                                  value={question.bloomLevel}
                                  onChange={(e) =>
                                    updateQuestion(moduleIndex, qIndex, "bloomLevel", e.target.value)
                                  }
                                  className="w-full px-3 py-2 bg-slate-800/50 border border-slate-600 rounded-md text-white"
                                >
                                  <option value="L1">L1 - Remember</option>
                                  <option value="L2">L2 - Understand</option>
                                  <option value="L3">L3 - Apply</option>
                                </select>
                              </div>

                              <div>
                                <label className="block text-xs text-slate-300 mb-1">Course Outcome</label>
                                <select
                                  value={question.courseOutcome}
                                  onChange={(e) =>
                                    updateQuestion(moduleIndex, qIndex, "courseOutcome", e.target.value)
                                  }
                                  className="w-full px-3 py-2 bg-slate-800/50 border border-slate-600 rounded-md text-white"
                                >
                                  <option value="CO1">CO1</option>
                                  <option value="CO2">CO2</option>
                                  <option value="CO3">CO3</option>
                                  <option value="CO4">CO4</option>
                                  <option value="CO5">CO5</option>
                                </select>
                              </div>
                            </div>
                          </div>

                          <button
                            onClick={() => deleteQuestion(moduleIndex, qIndex)}
                            className="text-red-400 hover:text-red-300 p-2 rounded-md"
                          >
                            <Trash2 className="w-5 h-5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={() => addQuestion(moduleIndex)}
                    className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-4 py-2 rounded-md"
                  >
                    <Plus className="w-4 h-4" /> Add Question
                  </button>
                  <button
                    onClick={() => randomizeQuestions(moduleIndex)}
                    className="flex items-center gap-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white px-4 py-2 rounded-md"
                  >
                    <Settings className="w-4 h-4" /> Randomize
                  </button>
                </div>
              </div>
            ))}

            <div className="flex gap-4">
              <button
                onClick={() => setCurrentStep("config")}
                className="flex-1 bg-slate-700/40 text-white py-3 rounded-md border border-slate-600"
              >
                Back to Config
              </button>
              <button
                onClick={generatePDF}
                disabled={loading}
                className="flex-1 bg-gradient-to-r from-green-600 to-emerald-600 text-white py-3 rounded-md flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Download className="w-5 h-5" /> Generate Paper
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* Preview */}
        {currentStep === "preview" && (
          <div className="bg-slate-800/60 backdrop-blur-xl rounded-2xl shadow p-6 border border-slate-700/50">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-bold text-white">Paper Preview</h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setCurrentStep("modules")}
                  className="px-3 py-2 bg-slate-700/40 text-white rounded-md"
                >
                  Back to Edit
                </button>
                <button
                  onClick={downloadPDF}
                  className="px-3 py-2 bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-md flex items-center gap-2"
                >
                  <Download className="w-5 h-5" /> Download PDF
                </button>
              </div>
            </div>

            <div className="bg-slate-900/60 p-6 rounded-lg border border-slate-700/50 mb-4 max-h-[56vh] overflow-y-auto text-slate-200 font-mono text-sm whitespace-pre-wrap">
              {paperPreview || "No preview available"}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default QuestionPaperGenerator;
