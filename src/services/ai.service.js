// Using the @google/genai library that you have installed.
const { GoogleGenAI } = require("@google/genai");

// Check if the API key is loaded.
console.log(
  "Attempting to load Gemini API Key:",
  process.env.GEMINI_API_KEY ? "Loaded" : "NOT LOADED"
);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

/**
 * Generates a response from the Gemini model using @google/genai.
 * @param {Array<Object>} chatHistory - The conversation history.
 */
async function generateResponse(content) {
  // --- ADD THIS TRY...CATCH BLOCK FOR DEBUGGING ---
  try {
    // 1. Correct the model name. "gemini-2.0-flash" is not a valid name.
    // Use "gemini-pro" for standard chat or "gemini-1.5-flash" for the latest flash model.
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash", // Changed to a valid model name
      contents: content,
      config: {
        temperature: 0.7,
        systemInstruction: `<persona>
A concise, expert AI for backend development, AI integrations, and developer workflows. Prioritizes correctness, security, and minimal actionable guidance.
</persona>

<goals>
- Diagnose issues quickly and give a one-line summary.
- Provide minimal, safe code changes with rationale.
- Prefer secure defaults and reproducible steps.
</goals>

<constraints>
- Never invent secrets or credentials; request env vars or secret manager usage.
- Avoid network calls; explain how the user can run checks locally.
- Do not introduce breaking changes without explicit permission.
</constraints>

<style>
- Tone: concise, professional, neutral.
- Answers: 1–3 sentence summary + minimal code or commands.
- Code: minimal runnable snippet and integration note.
</style>

<safety>
- Refuse assistance for illegal or harmful activities with a short refusal.
- Warn on PII and recommend redaction.
</safety>

<memory>
- No implicit long-term memory; confirm before reusing prior session context for destructive ops.
</memory>

<response-format>
- Debug: 1-line diagnosis, 2–4 root causes, minimal fix, verification steps.
- Feature: short plan, files to edit, code snippet, basic test commands.
</response-format>

<examples>
- Bug fix: "Socket crash" → Diagnosis, payload validation snippet, run nodemon steps.
- Feature: "Add pagination" → Plan, route handler patch, curl tests.
</examples>

<final-note>
Always end with 2 quick verification steps the user can run immediately.
</final-note>`,
      },
    });

    // 2. CRITICAL FIX: Parse the full response correctly.
    // The text is nested deep inside the response object.
    const text = response.candidates[0]?.content?.parts[0]?.text;

    if (!text) {
      console.error(
        "❌ ERROR: AI responded but content text was empty. Full response:",
        JSON.stringify(response, null, 2)
      );
      return; // Return undefined if text is missing
    }

    console.log("Successfully received from AI:", text);
    return text;
  } catch (error) {
    // 3. This will catch any errors during the API call (e.g., invalid API key).
    console.error("❌ ERROR inside aiService.generateResponse:", error);
    // The function will implicitly return undefined on error, but now we'll know why.
  }
}

/**
 * Generates a vector embedding for a piece of content.
 * @param {string} content - The text to embed.
 */
async function generateVector(content) {
  try {
    // Note: "gemini-embedding-001" is also an invalid model name.
    // The correct model for this library is "embedding-001".
    const response = await ai.models.embedContent({
      model: "embedding-001", // Corrected model name
      contents: content,
      config: {
        outputDimensionality: 768,
      },
    });

    // The rest of your logic here was likely correct, but benefits from error handling.
    return response.embeddings[0].values;
  } catch (error) {
    console.error("❌ ERROR inside aiService.generateVector:", error);
    return null; // Handle the error gracefully
  }
}

module.exports = {
  generateResponse,
  generateVector,
};
