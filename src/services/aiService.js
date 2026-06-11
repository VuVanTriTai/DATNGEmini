const { GoogleGenAI, Type } = require("@google/genai");

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from environment. Configure it in Settings > Secrets.");
  }
  return new GoogleGenAI({ apiKey });
}

/**
 * AI-powered Lesson Meta generator. Creates important notes and quiz questions.
 */
async function generateLessonMeta({
  context,
  searchTopic,
  objective,
  bloomLevel = "Understand",
  quizBounds = { min: 3, max: 5 },
  profile = { focus: "theory", depth: "basic" },
  formulaNotes = ""
}) {
  const ai = getGeminiClient();

  const systemInstruction = `Bạn là một trợ lý AI giáo dục chuyên nghiệp và sắc sảo. 
Nhiệm vụ của bạn là dựa trên bối cảnh tài liệu (CONTEXT) để sinh ra:
1. "importantNotes": Danh sách 3-5 tóm tắt ý quan trọng cốt lõi, hữu ích, trực diện, không sáo rỗng.
2. "summary": Bản tóm tắt tóm gọn bài giảng (150-250 từ) phù hợp với mục tiêu đề ra.
3. "quiz": Bộ câu hỏi trắc nghiệm khách quan 4 phương án (A, B, C, D) đạt yêu cầu học thuật sâu sắc.

Yêu cầu cụ thể:
- Số câu quiz tối thiểu: ${quizBounds.min || 3}, tối đa: ${quizBounds.max || 5}.
- Định hướng học tập: ${profile.focus === "practice" ? "THỰC HÀNH (thiên về kịch bản, tình huống, bài tập, áp dụng thực tế)" : "LÝ THUYẾT (thiên về định nghĩa cơ bản, logic nguyên lý, kiểm tra hiểu biết)"}.
- Độ sâu kiến thức: ${profile.depth === "deep" ? "CHUYÊN SÂU (thử thách tư duy phi trích dẫn nguyên văn, câu hỏi suy luận)" : "CƠ BẢN (dễ hiểu, rõ ràng)"}.
${formulaNotes ? `- Các lưu ý về công thức đặc thù: ${formulaNotes}` : ""}

CẤM tuyết đối ghi "Đúng theo bài:", "Đúng theo tài liệu:" hay nhãn đáp án bên trong nội dung phương án viết bằng chữ. Chữ phương án phải hoàn toàn tự nhiên trung lập.`;

  const userPrompt = `Hãy tạo nội dung Lesson Meta (ghi chú + tóm tắt + bộ câu hỏi quiz trắc nghiệm) từ CONTEXT dưới đây:

CHỦ ĐỀ: ${searchTopic}
MỤC TIÊU: ${objective}
MỨC ĐỘ BLOOM: ${bloomLevel}

CONTEXT:
${context}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          importantNotes: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Mảng danh sách tóm tắt ghi chú quan trọng từ bài giảng"
          },
          summary: {
            type: Type.STRING,
            description: "Tóm tắt ngắn gọn khái quát bài học"
          },
          quiz: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING, description: "Nội dung câu hỏi trắc nghiệm" },
                options: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "Mảng chứa đúng 4 lựa chọn (phương án nhiễu + đúng)"
                },
                correctAnswer: { type: Type.STRING, description: "Nội dung chữ chính xác tương ứng với một trong các lựa chọn" },
                explanation: { type: Type.STRING, description: "Giải thích ngắn gọn vì sao đáp án đó là đúng đối với người học" }
              },
              required: ["question", "options", "correctAnswer", "explanation"]
            }
          }
        },
        required: ["importantNotes", "summary", "quiz"]
      }
    }
  });

  return response.text;
}

/**
 * AI Grade Assignment.
 * Grades a student's answer code or descriptive context against the teacher's model answer.
 */
async function gradeAssignmentByAI(studentSubmission, instructorSolution, lessonContext) {
  const ai = getGeminiClient();

  const systemInstruction = `Bạn là một đại giáo sư AI chấm điểm bài làm và bài tập tự luận của các học viên một cách khách quan, công tâm, chi tiết và sắc sảo học thuật.
Nhiệm vụ của bạn là so sánh bài nộp của học viên (Student Submission) với đáp án giải mẫu của giảng viên (Instructor Solution) cùng tài liệu tham khảo cốt lõi bài giảng (Lesson Context).
Hãy chấm điểm bài nộp theo thang điểm 100 và cung cấp phản hồi xây dựng chi tiết (viết bằng tiếng Việt).`;

  const userPrompt = `Hãy chấm bài làm bài tập của học viên dưới đây và xuất ra cấu trúc JSON:

[Lý thuyết tham khảo (Lesson Context)]:
${lessonContext}

[Đáp án mẫu từ giáo viên (Instructor Solution)]:
${instructorSolution}

[Bài làm thực tế của học viên (Student Submission)]:
${studentSubmission}`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: userPrompt,
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: {
            type: Type.INTEGER,
            description: "Điểm số thích hợp gán từ 0 đến 100"
          },
          feedback: {
            type: Type.STRING,
            description: "Phản hồi nhận xét chi tiết ưu nhược điểm và hướng dẫn cải tiến bằng tiếng Việt"
          }
        },
        required: ["score", "feedback"]
      }
    }
  });

  return response.text;
}

module.exports = {
  generateLessonMeta,
  gradeAssignmentByAI,
};
