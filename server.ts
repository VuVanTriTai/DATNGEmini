import dotenv from "dotenv";
dotenv.config();

import express from "express";
import path from "path";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import uploadRoutes from "./server/routes/upload.routes.js";
import extractionRoutes from "./server/routes/extraction.routes.js";
import displayRoutes from "./server/routes/display.routes.js";

const app = express();
const PORT = 3000;

// Set up JSON body parser with increased limit to handle document base64 payloads
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// Register Cloudinary document and image upload API routes
app.use("/api", uploadRoutes);
app.use("/api", extractionRoutes);
app.use("/api", displayRoutes);

// Helper to get Gemini Client with lazy-initialization to avoid crashes if apiKey is missing on server start
let aiClient: GoogleGenAI | null = null;
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not defined in the environment. Please configure it in Settings > Secrets.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

// REST Endpoint: Extract Document Content
app.post("/api/extract", async (req, res) => {
  try {
    const { fileData, mimeType, fileName } = req.body;

    if (!fileData || !mimeType) {
      return res.status(400).json({ error: "Thiếu dữ liệu fileBase64 hoặc MIME type." });
    }

    const ai = getGeminiClient();

    // Check if the format is supported. Gemini supports image types and application/pdf.
    // If it's a plain text file, we can also extract it using content.
    let contentPart: any;
    if (mimeType.startsWith("image/") || mimeType === "application/pdf") {
      contentPart = {
        inlineData: {
          mimeType: mimeType,
          data: fileData.split(",")[1] || fileData, // Remove standard data URI prefix if it exists
        },
      };
    } else if (mimeType.startsWith("text/")) {
      // Decode text file and present as text part
      const textContent = Buffer.from(fileData.split(",")[1] || fileData, "base64").toString("utf-8");
      contentPart = {
        text: `Đọc và phân tích file văn bản sau:\n\n${textContent}`,
      };
    } else {
      return res.status(400).json({ error: "Định dạng file không được hỗ trợ. Vui lòng tải lên file Ảnh (PNG, JPEG), PDF, hoặc Văn bản (.txt)." });
    }

    const systemPrompt = `Bạn là một trợ lý AI phân tích và trích xuất tài liệu siêu tốc bậc cao. 
Nhiệm vụ của bạn là đọc kỹ tài liệu được tải lên (có thể là hoá đơn, tài liệu kỹ thuật, sơ đồ, Resume/CV, bảng lương, báo cáo tài chính, có thể chứa hình ảnh, sơ đồ, chữ ký, bảng biểu).
Hãy phân tích cực kỳ chi tiết và chính xác, sau đó xuất kết quả dưới dạng cấu trúc JSON chi tiết bằng TIẾNG VIỆT (hoặc giữ nguyên tiếng Anh nếu là thuật ngữ chuyên ngành).

Hãy tuân thủ nghiêm ngặt cấu trúc JSON mong muốn sau:
{
  "title": "Tiêu đề tài liệu (nếu không có tự đặt tiêu đề mô tả ngắn gọn)",
  "summary": "Tóm tắt tổng quan nội dung tài liệu (khoảng 3-4 câu)",
  "confidence": 95, // Điểm tin cậy ước tính trong khoảng 0-100 dựa trên độ rõ nét
  "metadata": [
    {
      "key": "Mã hóa đơn / ID",
      "value": "INV-2026-001",
      "group": "Thông tin chung"
    },
    ...
  ],
  "sections": [
    {
      "heading": "Tên chương / Mục chính",
      "content": "Nội dung văn bản mô tả cụ thể của mục này..."
    }
  ],
  "tables": [
    {
      "name": "Tên bảng dữ liệu",
      "headers": ["Cột 1", "Cột 2", "Cột 3"],
      "rows": [
        ["Giá trị hàng 1 ô 1", "Giá trị hàng 1 ô 2", "Giá trị hàng 1 ô 3"],
        ["Giá trị hàng 2 ô 1", "Giá trị hàng 2 ô 2", "Giá trị hàng 2 ô 3"]
      ]
    }
  ],
  "visuals": [
    {
      "type": "image" | "chart" | "diagram" | "signature" | "logo",
      "description": "Mô tả cực kỳ chi tiết về hình ảnh, biểu đồ, sơ đồ, chữ ký, logo xuất hiện trong file này (Ví dụ: Biểu đồ cột thể hiện mức tăng trường quý 1 tăng vọt 15% mốc 500 triệu)",
      "locationHint": "Vị trí xuất hiện (VD: Góc trên bên trái, cuối trang 1)"
    }
  ]
}

Chú ý:
- Nếu tài liệu không chứa bảng biểu, hãy trả về mảng "tables" rỗng []
- Nếu tài liệu không chứa hình ảnh/visuals, hãy trả về mảng "visuals" rỗng []
- Trích xuất dữ liệu thô chính xác, không được bỏ qua thông tin số liệu cốt lõi hay bảng số liệu!`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: [
        contentPart,
        { text: "Hãy phân tích và trích xuất tài liệu này thành định dạng JSON chuẩn tiếng Việt theo hướng dẫn của hệ thống." }
      ],
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            summary: { type: Type.STRING },
            confidence: { type: Type.NUMBER },
            metadata: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  key: { type: Type.STRING },
                  value: { type: Type.STRING },
                  group: { type: Type.STRING },
                },
                required: ["key", "value", "group"],
              },
            },
            sections: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  heading: { type: Type.STRING },
                  content: { type: Type.STRING },
                },
                required: ["heading", "content"],
              },
            },
            tables: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  headers: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                  rows: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                },
                required: ["name", "headers", "rows"],
              },
            },
            visuals: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  type: { type: Type.STRING },
                  description: { type: Type.STRING },
                  locationHint: { type: Type.STRING },
                },
                required: ["type", "description", "locationHint"],
              },
            },
          },
          required: ["title", "summary", "confidence", "metadata", "sections", "tables", "visuals"],
        },
      },
    });

    const textOutput = response.text;
    if (!textOutput) {
      throw new Error("Không nhận được dữ liệu phản hồi từ mô hình AI.");
    }

    const parsedData = JSON.parse(textOutput.trim());
    return res.json(parsedData);

  } catch (error: any) {
    console.error("Lỗi xử lý trích xuất tài liệu:", error);
    return res.status(500).json({
      error: "Không thể trích xuất tài liệu.",
      message: error.message || error,
    });
  }
});

// Configure Vite or Static production server middleware
async function setupServer() {
  if (process.env.NODE_ENV !== "production") {
    // Development Mode - Use Vite Dev Middleware
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    console.log("Vite development server middleware loaded.");
  } else {
    // Production Mode - Serve precompiled files from 'dist'
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Production middleware serving static files from dist.");
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server is running at http://localhost:${PORT}`);
  });
}

setupServer().catch((err) => {
  console.error("Vấn đề khởi chạy Server:", err);
});
