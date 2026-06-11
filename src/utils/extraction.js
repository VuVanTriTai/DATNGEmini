import { GoogleGenAI, Type } from "@google/genai";
import fetch from "node-fetch";

/**
 * Lazy configures Gemini instances.
 */
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing from environment. Configure it in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

/**
 * Fetch a document from a URL and return its base64 data and mimeType
 */
async function fetchDocumentFromUrl(url) {
  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Failed to download resource from URL with status: ${res.status}`);
    }
    const buffer = await res.buffer();
    const mimeType = res.headers.get("content-type") || "application/pdf";
    return {
      data: buffer.toString("base64"),
      mimeType,
    };
  } catch (error) {
    console.error("fetchDocumentFromUrl failed:", error);
    throw error;
  }
}

/**
 * Executes a structural parse on the document via Gemini.
 * Maps exact page layout, table rows, and visuals descriptions for high-quality chunking.
 * Supports source as remote URL, local path, Buffer, or Base64 string.
 */
export async function extractStructuralBlocks(source, mimeTypeOverride) {
  const ai = getGeminiClient();
  let data;
  let finalMimeType = mimeTypeOverride;

  if (Buffer.isBuffer(source)) {
    data = source.toString("base64");
    if (!finalMimeType) finalMimeType = "application/pdf";
  } else if (typeof source === "string") {
    if (source.startsWith("data:") || /^([A-Za-z0-9+/]{4})*([A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(source.replace(/[\s\n\r]/g, ""))) {
      // Base64 string source
      const parts = source.split(",");
      data = parts[1] || parts[0];
      if (source.startsWith("data:")) {
        const mimeMatch = source.match(/data:([^;]+);base64/);
        if (mimeMatch) finalMimeType = mimeMatch[1];
      }
    } else if (/^https?:\/\//i.test(source)) {
      // Remote URL address
      const fetched = await fetchDocumentFromUrl(source);
      data = fetched.data;
      if (!finalMimeType) finalMimeType = fetched.mimeType;
    } else {
      // Local file path
      const fs = await import("fs/promises");
      const path = await import("path");
      const fileBuffer = await fs.readFile(source);
      data = fileBuffer.toString("base64");
      const ext = path.extname(source).toLowerCase();
      if (!finalMimeType) {
        if (ext === ".pdf") finalMimeType = "application/pdf";
        else if ([".png", ".jpg", ".jpeg", ".webp", ".bmp", ".gif"].includes(ext)) {
          finalMimeType = `image/${ext.slice(1) === "jpg" ? "jpeg" : ext.slice(1)}`;
        } else {
          finalMimeType = "application/octet-stream";
        }
      }
    }
  } else if (source && typeof source === "object" && (source.buffer || source.path)) {
    // Multer upload file object support
    const fs = await import("fs/promises");
    if (source.buffer) {
      data = source.buffer.toString("base64");
    } else {
      const fileBuffer = await fs.readFile(source.path);
      data = fileBuffer.toString("base64");
    }
    if (!finalMimeType) finalMimeType = source.mimetype;
  } else {
    throw new Error("Invalid source format provided for structural block extraction. Expected URL, PATH, Buffer, file object, or Base64.");
  }

  // Multi-modal source part
  const documentPart = {
    inlineData: {
      mimeType: finalMimeType || "application/pdf",
      data,
    },
  };

  const systemPrompt = `Bạn là một chuyên gia thấu thị dữ liệu và thiết lập tài liệu cao cấp.
Nhiệm vụ của bạn là đọc và phân tích TOÀN BỘ tài liệu này (PDF hoặc Ảnh) một cách cực kỳ chi tiết, giữ nguyên cấu trúc dòng, đề mục, bảng biểu và hình ảnh theo thứ tự xuất hiện từ trên xuống dưới, từ trang 1 đến trang cuối.

YÊU CẦU:
1. Chia tài liệu thành các "StructureBlock" (khối cấu trúc) riêng lẻ theo đúng trật tự xuất hiện nối tiếp nhau.
2. Mỗi block phải ghi nhận rõ ràng:
   - "type": "heading" (tiêu đề đề mục lớn nhỏ), "text" (đoạn văn), "table" (bảng), "image" (ảnh, chữ ký, con dấu, biểu đồ), "list" (danh sách bullet points).
   - "pageNumber": Trang chứa nội dung đó (bắt đầu từ 1).
   - "content": Nội dung chữ của khối đó. Đối với "table", chuyển đổi toàn bộ bảng thành Markdown Table hoặc biểu diễn chữ có cấu trúc sắc cạnh. Đối với "image", viết mô tả chi tiết giải đoán bức ảnh đó.
   - "locationHint": Gợi ý tọa độ / vị trí trực trực quan của phần tử trên trang (ví dụ: "Góc trên bên phải", "Phần cam kết cuối chương", "Header trang 2", v.v.).
   - "tableData": Chỉ bắt buộc nếu "type" là "table". Phải bóc chi tiết headers và rows tương thích chính xác hoàn toàn.
   - "visualDetail": Chỉ bắt buộc nếu "type" là "image". Ghi nhận loại ảnh (chart, signature, etc.) và mô tả thấu hiểu của nó.

Định dạng JSON đầu ra bắt buộc tuân theo Schema chi tiết phía dưới để phục vụ mục đích CHUNK tài liệu cho RAG (Retrieval-Augmented Generation) thông minh. Hãy trích nghĩa toàn diện, không bỏ sót bất kỳ ô dữ liệu nào trong bảng!`;

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash",
    contents: [
      documentPart,
      { text: "Hãy phân tích rành mạch cấu trúc, bố cục và trích xuất các mảng khối dữ liệu trong tài liệu theo đúng định dạng cấu trúc JSON yêu cầu." }
    ],
    config: {
      systemInstruction: systemPrompt,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: "Tiêu đề bao quát của tài liệu" },
          language: { type: Type.STRING, description: "Ngôn ngữ chủ đạo (Ví dụ: vi, en, v.v.)" },
          totalPageCount: { type: Type.INTEGER, description: "Tổng số trang phát hiện được" },
          blocks: {
            type: Type.ARRAY,
            description: "Danh sách tuần tự các khối dữ liệu từ đầu tới cuối",
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: "UUID hoặc chuỗi định danh tự tăng duy nhất (VD: block-1, block-2)" },
                type: { 
                  type: Type.STRING, 
                  enum: ["heading", "text", "table", "image", "list"] 
                },
                sequenceNumber: { type: Type.INTEGER, description: "Thứ tự xuất hiện tuyến tính (1, 2, 3...)" },
                pageNumber: { type: Type.INTEGER, description: "Trang chứa khối phần tử này" },
                content: { type: Type.STRING, description: "Chuỗi ký tự hoặc Markdown biểu thị nội dung chi tiết khối" },
                locationHint: { type: Type.STRING, description: "Mô tả tọa dộ hoặc khu vực vật lý của block trên trang giấy" },
                tableData: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    headers: { type: Type.ARRAY, items: { type: Type.STRING } },
                    rows: { 
                      type: Type.ARRAY, 
                      items: { type: Type.ARRAY, items: { type: Type.STRING } } 
                    }
                  }
                },
                visualDetail: {
                  type: Type.OBJECT,
                  properties: {
                    visualType: { type: Type.STRING, enum: ["image", "chart", "diagram", "signature", "logo"] },
                    description: { type: Type.STRING, description: "Mô tả chi tiết giải đoán đồ họa" },
                    caption: { type: Type.STRING }
                  }
                }
              },
              required: ["id", "type", "sequenceNumber", "pageNumber", "content"]
            }
          }
        },
        required: ["title", "language", "totalPageCount", "blocks"]
      }
    }
  });

  if (!response.text) {
    throw new Error("Không lấy được kết quả phân cấu trúc từ Gemini.");
  }

  const parsed = JSON.parse(response.text.trim());
  return parsed;
}
