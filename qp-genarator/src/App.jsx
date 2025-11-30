import { Routes, Route } from "react-router-dom";
import QuestionPaperGenerator from "./pages/QuestionPaperGenerator";

function App() {
  return (
    <Routes>
      {/* Home route */}
      <Route path="/" element={<h1>Welcome to QP Generator</h1>} />

      {/* Your Question Paper Generator Route */}
      <Route path="/qp" element={<QuestionPaperGenerator />} />
    </Routes>
  );
}

export default App;
