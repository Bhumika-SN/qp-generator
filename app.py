from reportlab.platypus import Image
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import random
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
import io
import base64
import traceback

app = FastAPI(title="Question Paper Generator API")

# CORS middleware - configured to allow all origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"]
)

# Models


class Question(BaseModel):
    id: int
    text: str
    marks: int
    bloomLevel: str
    courseOutcome: str
    isSubQuestion: bool = False
    parentIndex: Optional[int] = None


class Module(BaseModel):
    id: int
    name: str
    markScheme: str  # "7+7+6" or "10+10" or "10"
    questions: List[Question]


class PaperConfig(BaseModel):
    courseCode: str
    courseName: str
    semester: str
    duration: str
    department: str


class QuestionPaper(BaseModel):
    paperType: str  # "50" or "100"
    paperConfig: PaperConfig
    modules: List[Module]


class QuestionBank(BaseModel):
    moduleId: int
    questions: List[Question]


# In-memory storage (replace with database in production)
question_banks = {}


@app.get("/")
def read_root():
    return {"message": "Question Paper Generator API", "version": "1.0"}


@app.post("/api/question-bank/add")
async def add_to_question_bank(bank: QuestionBank):
    """Add questions to the question bank for a module"""
    if bank.moduleId not in question_banks:
        question_banks[bank.moduleId] = []

    question_banks[bank.moduleId].extend(bank.questions)
    return {
        "message": "Questions added to bank",
        "total_questions": len(question_banks[bank.moduleId])
    }


@app.get("/api/question-bank/{module_id}")
async def get_question_bank(module_id: int):
    """Get all questions from the bank for a specific module"""
    if module_id not in question_banks:
        return {"questions": []}
    return {"questions": question_banks[module_id]}


@app.post("/api/paper/randomize")
async def randomize_questions(module_id: int, count: int = 4):
    """Randomly select questions from the bank"""
    if module_id not in question_banks:
        raise HTTPException(
            status_code=404, detail="No questions in bank for this module")

    available = question_banks[module_id]
    if len(available) < count:
        raise HTTPException(
            status_code=400,
            detail=f"Not enough questions. Need {count}, have {len(available)}"
        )

    selected = random.sample(available, count)
    return {"questions": selected}


@app.post("/api/paper/generate")
async def generate_paper(paper: QuestionPaper):
    """Generate a formatted question paper"""

    try:
        print(f"Received request for {paper.paperType} marks paper")
        print(
            f"Course: {paper.paperConfig.courseCode} - {paper.paperConfig.courseName}")
        print(f"Number of modules: {len(paper.modules)}")

        # Validate paper structure
        if paper.paperType == "50" and len(paper.modules) != 3:
            raise HTTPException(
                status_code=400, detail="50 marks paper must have 3 modules")
        elif paper.paperType == "100" and len(paper.modules) != 5:
            raise HTTPException(
                status_code=400, detail="100 marks paper must have 5 modules")

        # Validate each module has enough questions
        for i, module in enumerate(paper.modules):
            marks = [int(m)
                     for m in module.markScheme.replace('+', ' ').split()]
            required = len(marks) * 2
            if len(module.questions) < required:
                raise HTTPException(
                    status_code=400,
                    detail=f"Module {i+1} needs at least {required} questions, has {len(module.questions)}"
                )

        # Generate text format
        print("Generating text format...")
        text_paper = generate_text_format(paper)

        # Generate PDF
        print("Generating PDF...")
        pdf_bytes = generate_pdf_format(paper)
        pdf_base64 = base64.b64encode(pdf_bytes).decode('utf-8')

        print("Paper generated successfully!")

        return {
            "text": text_paper,
            "pdf": pdf_base64,
            "filename": f"{paper.paperConfig.courseCode}_QuestionPaper_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        }

    except HTTPException:
        raise
    except Exception as e:
        print(f"Error generating paper: {str(e)}")
        print(traceback.format_exc())
        raise HTTPException(
            status_code=500, detail=f"Failed to generate paper: {str(e)}")


def generate_text_format(paper: QuestionPaper) -> str:
    """Generate text format of the question paper"""
    lines = []

    # Header
    lines.append("=" * 80)
    lines.append(f"{paper.paperConfig.department}".center(80))
    lines.append(
        f"{paper.paperConfig.semester} Semester B.E Degree Examination".center(80))
    lines.append(
        f"{paper.paperConfig.courseName} - {paper.paperConfig.courseCode}".center(80))
    lines.append("=" * 80)
    lines.append(
        f"TIME: {paper.paperConfig.duration} Hours{' ' * 40}Max. Marks: {paper.paperType}")
    lines.append("=" * 80)
    lines.append("")

    # Instructions
    if paper.paperType == "50":
        lines.append("Note: Answer any TWO full questions from each MODULE.")
    else:
        lines.append(
            "Note: Answer any FIVE full questions, choosing at least ONE question from each MODULE.")
    lines.append("")
    lines.append("=" * 80)
    lines.append("")

    # Modules and Questions
    question_num = 1
    for module in paper.modules:
        lines.append(f"{module.name}")
        lines.append("-" * 80)

        # Parse mark scheme
        marks = [int(m) for m in module.markScheme.replace('+', ' ').split()]
        questions_per_set = len(marks)

        # Group questions into OR sections
        total_questions = len(module.questions)
        half = total_questions // 2

        # First set of questions
        lines.append(f"Q.{question_num:02d}")
        q_idx = 0
        for i, mark in enumerate(marks):
            if q_idx < half:
                q = module.questions[q_idx]
                sub_letter = chr(97 + i)  # a, b, c
                lines.append(f"  {sub_letter}) {q.text}")
                lines.append(
                    f"     [{q.marks} Marks, {q.bloomLevel}, {q.courseOutcome}]")
                lines.append("")
                q_idx += 1

        question_num += 1
        lines.append("OR")
        lines.append("")

        # Second set of questions
        lines.append(f"Q.{question_num:02d}")
        for i, mark in enumerate(marks):
            if q_idx < total_questions:
                q = module.questions[q_idx]
                sub_letter = chr(97 + i)  # a, b, c
                lines.append(f"  {sub_letter}) {q.text}")
                lines.append(
                    f"     [{q.marks} Marks, {q.bloomLevel}, {q.courseOutcome}]")
                lines.append("")
                q_idx += 1

        question_num += 1
        lines.append("")
        lines.append("=" * 80)
        lines.append("")

    return "\n".join(lines)


def generate_pdf_format(paper: QuestionPaper) -> bytes:
    LOGO_PATH = "/home/bhumika-sn/Downloads/svcelogo.jpeg"   # Your uploaded SVCE logo

    buffer = io.BytesIO()

    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=25,
        leftMargin=25,
        topMargin=30,
        bottomMargin=25
    )

    elements = []

    # STYLES
    styles = getSampleStyleSheet()

    title_center = ParagraphStyle(
        "TitleCenter",
        fontSize=14,
        alignment=TA_CENTER,
        spaceAfter=6,
        fontName="Helvetica-Bold"
    )

    header_center = ParagraphStyle(
        "HeaderCenter",
        fontSize=12,
        alignment=TA_CENTER,
        fontName="Helvetica-Bold"
    )

    normal_center = ParagraphStyle(
        "NormalCenter",
        fontSize=10,
        alignment=TA_CENTER
    )

    note_style = ParagraphStyle(
        "Note",
        fontSize=10,
        leading=12,
        alignment=TA_LEFT
    )

    q_text_style = ParagraphStyle(
        "QText",
        fontSize=10,
        leading=13,
        alignment=TA_LEFT
    )

    table_header_style = ParagraphStyle(
        "TableHeader",
        fontSize=10,
        alignment=TA_CENTER,
        fontName="Helvetica-Bold"
    )

    table_center = ParagraphStyle(
        "Center",
        fontSize=10,
        alignment=TA_CENTER
    )

   # ========== HEADER WITH REAL LOGO (LEFT) + COLLEGE NAME (RIGHT) ==========

    try:
        # Increase width, auto-scale height
        logo = Image(LOGO_PATH, width=270, height=50)
    except:
        logo = None

    # Center logo
    if logo:
        logo.hAlign = "CENTER"
        elements.append(logo)
        elements.append(Spacer(1, 8))

    # ===== COURSE TITLE EXACTLY LIKE SCREENSHOT =====

    course_block = Paragraph(
        f"<b>{paper.paperConfig.semester} Semester B.E Degree Examination</b><br/>",

        ParagraphStyle(
            "CourseTitle",
            fontSize=13,
            alignment=TA_CENTER,
            leading=16,
            fontName="Helvetica-Bold"
        )
    )
    elements.append(course_block)
    elements.append(Spacer(1, 15))

    # TIME & MARKS (center aligned EXACTLY like screenshot)
    elements.append(
        Paragraph(
            f"TIME: {paper.paperConfig.duration}hrs &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; {paper.paperConfig.courseName} ({paper.paperConfig.courseCode}) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; Max. Marks: {paper.paperType}",
            ParagraphStyle("TimeMarks", fontSize=11, alignment=TA_CENTER)
        )
    )
    elements.append(Spacer(1, 15))

    # NOTES EXACTLY LIKE SCREENSHOT
    elements.append(Paragraph(
        "1. Answer any FIVE full questions, choosing at least ONE question from each MODULE.", note_style))
    elements.append(
        Paragraph("2. Use of approved Tables/Manual is permitted.", note_style))
    elements.append(
        Paragraph("3. M = Marks, L = Bloom’s level, C = Course outcome.", note_style))
    elements.append(Spacer(1, 14))

    # ----------------------------------------
    # MODULES WITH EXACT VTU GRID
    # ----------------------------------------
    question_no = 1

    for module_index, module in enumerate(paper.modules, start=1):

        # MODULE TITLE ROW
        module_header = Table(
            [[Paragraph(
                f"<b>MODULE - {module_index}</b>", table_header_style)]],
            colWidths=[520]
        )
        module_header.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.lightgrey),
            ("BOX", (0, 0), (-1, -1), 1, colors.black),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
        ]))

        elements.append(module_header)
        elements.append(Spacer(1, 4))

        # BUILD GRID TABLE CONTENT
        table_data = []

        # HEADER ROW
        table_data.append([
            Paragraph("<b>Q.No</b>", table_header_style),
            Paragraph("<b>Question</b>", table_header_style),
            Paragraph("<b>M</b>", table_header_style),
            Paragraph("<b>L</b>", table_header_style),
            Paragraph("<b>C</b>", table_header_style),
        ])

        marks_scheme = [int(x)
                        for x in module.markScheme.replace("+", " ").split()]
        half = len(module.questions) // 2

        # --------------- FIRST SET (Q.n) ---------------
        for i, q in enumerate(module.questions[:half]):
            sub = chr(97+i)
            q_no = f"Q.{question_no:02d} {sub}"
            table_data.append([
                Paragraph(q_no, table_center),
                Paragraph(q.text, q_text_style),
                Paragraph(str(q.marks), table_center),
                Paragraph(q.bloomLevel, table_center),
                Paragraph(q.courseOutcome, table_center)
            ])

        # OR ROW
        table_data.append([
            Paragraph("<b>OR</b>", table_center),
            "", "", "", ""
        ])

        # --------------- SECOND SET (Q.n+1) ---------------
        for i, q in enumerate(module.questions[half:]):
            sub = chr(97+i)
            q_no = f"Q.{question_no+1:02d} {sub}"
            table_data.append([
                Paragraph(q_no, table_center),
                Paragraph(q.text, q_text_style),
                Paragraph(str(q.marks), table_center),
                Paragraph(q.bloomLevel, table_center),
                Paragraph(q.courseOutcome, table_center)
            ])

        question_no += 2

        # GRID TABLE (EXACT VTU STYLE)
        module_table = Table(
            table_data,
            colWidths=[55, 300, 45, 45, 45]
        )

        module_table.setStyle(TableStyle([
            ("GRID", (0, 0), (-1, -1), 1, colors.black),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("ALIGN", (2, 1), (-1, -1), "CENTER"),
            ("LEFTPADDING", (1, 1), (1, -1), 4),
        ]))

        elements.append(module_table)
        elements.append(Spacer(1, 15))

    # Build PDF
    doc.build(elements)

    pdf_bytes = buffer.getvalue()
    buffer.close()
    return pdf_bytes


@app.post("/api/paper/validate")
async def validate_paper(paper: QuestionPaper):
    """Validate the question paper structure"""
    errors = []

    # Check module count
    expected_modules = 3 if paper.paperType == "50" else 5
    if len(paper.modules) != expected_modules:
        errors.append(
            f"Expected {expected_modules} modules, got {len(paper.modules)}")

    # Check each module
    for i, module in enumerate(paper.modules):
        # Check mark scheme
        marks = [int(m) for m in module.markScheme.replace('+', ' ').split()]
        required_questions = len(marks) * 2  # Need 2 sets for OR

        if len(module.questions) < required_questions:
            errors.append(
                f"Module {i+1}: Need at least {required_questions} questions for {module.markScheme} scheme, got {len(module.questions)}"
            )

        # Validate marks match
        for j, q in enumerate(module.questions):
            expected_mark = marks[j % len(marks)]
            if q.marks != expected_mark:
                errors.append(
                    f"Module {i+1}, Question {j+1}: Expected {expected_mark} marks, got {q.marks}"
                )

    if errors:
        return {"valid": False, "errors": errors}

    return {"valid": True, "message": "Paper structure is valid"}

# Additional endpoints


@app.get("/api/stats")
async def get_stats():
    """Get statistics about the question bank"""
    total_questions = sum(len(questions)
                          for questions in question_banks.values())
    modules_with_questions = len(question_banks)

    module_stats = {
        module_id: {
            "total": len(questions),
            "by_bloom": {
                "L1": sum(1 for q in questions if q.bloomLevel == "L1"),
                "L2": sum(1 for q in questions if q.bloomLevel == "L2"),
                "L3": sum(1 for q in questions if q.bloomLevel == "L3"),
            }
        }
        for module_id, questions in question_banks.items()
    }

    return {
        "total_questions": total_questions,
        "modules_with_questions": modules_with_questions,
        "module_stats": module_stats
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
