// =========================================================================
// 🏷️ FILE: server/utils/topicClassifier.js
// Description: Classifier to detect topic boundaries on document text chunks 
//              and query strings for efficient, filtered RAG querying.
// =========================================================================

const TOPIC_KEYWORDS = {
  database: [/database/i, /sql/i, /nosql/i, /mongodb/i, /mysql/i, /postgres/i, /oracle/i, /bảng dữ liệu/i, /truy vấn/i, /query/i, /thủ tục/i, /chỉ mục/i, /index/i],
  frontend: [/frontend/i, /html/i, /css/i, /javascript/i, /react/i, /vue/i, /angular/i, /giao diện/i, /tailwind/i, /styles/i, /ux\/ui/i, /component/i, /nút/i, /form/i],
  backend: [/backend/i, /nodejs/i, /express/i, /python/i, /django/i, /flask/i, /spring boot/i, /java/i, /c#/i, /api/i, /restful/i, /middleware/i, /router/i, /server/i, /định tuyến/i],
  devops: [/devops/i, /docker/i, /kubernetes/i, /aws/i, /cloud/i, /bảo mật/i, /security/i, /triển khai/i, /deploy/i, /pipeline/i, /ci\/cd/i, /github/i, /hosting/i],
  math: [/toán/i, /đại số/i, /giải tích/i, /hình học/i, /công thức/i, /math/i, /algebra/i, /statistics/i, /xác suất/i, /thống kê/i, /phương trình/i],
  science: [/khoa học/i, /vật lý/i, /hóa học/i, /sinh học/i, /vũ trụ/i, /physics/i, /chemistry/i, /biology/i, /nghiên cứu/i, /thí nghiệm/i],
};

/**
 * Classifies an array of document chunks with estimated topics based on content heuristics.
 * Each chunk is assigned a .topic key (defaults to "general").
 */
function classifyChunks(chunks) {
  if (!Array.isArray(chunks)) return [];
  
  return chunks.map((chunk, idx) => {
    const text = chunk.content || "";
    let detectedTopic = "general";
    
    for (const [topic, patterns] of Object.entries(TOPIC_KEYWORDS)) {
      if (patterns.some(pattern => pattern.test(text))) {
        detectedTopic = topic;
        break; // Match first topic of interest
      }
    }
    
    return {
      ...chunk,
      topic: detectedTopic,
      index: chunk.index ?? idx,
      wordCount: chunk.wordCount || text.split(/\s+/).filter(Boolean).length,
    };
  });
}

/**
 * Infer the topic restrictions from a user's question.
 * Returns an array of matched string topic categories, or an empty array if broad.
 */
function inferTopicsFromQuestion(question) {
  if (!question || typeof question !== "string") return [];
  
  const matched = [];
  for (const [topic, patterns] of Object.entries(TOPIC_KEYWORDS)) {
    if (patterns.some(pattern => pattern.test(question))) {
      matched.push(topic);
    }
  }
  
  return matched;
}

module.exports = {
  classifyChunks,
  inferTopicsFromQuestion,
};
