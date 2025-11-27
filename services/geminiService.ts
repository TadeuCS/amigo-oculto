import { GoogleGenAI, Type } from "@google/genai";

// Initialize the API client
// The API key must be obtained exclusively from the environment variable process.env.API_KEY.
const apiKey = process.env.API_KEY || '';

// Se a chave não existir, não quebramos a app imediatamente, mas as chamadas falharão.
const ai = apiKey ? new GoogleGenAI({ apiKey }) : null;

export const getGiftSuggestions = async (
  eventName: string,
  budget: number,
  recipientName: string
): Promise<Array<{ idea: string; description: string }>> => {
  if (!ai) {
    console.warn("API Key do Gemini não configurada.");
    return [
      { idea: "Configurar API Key", description: "Verifique a configuração da API Key." }
    ];
  }

  try {
    const prompt = `
      I am participating in a Secret Santa (Amigo Oculto).
      Event Description: "${eventName}"
      Budget Limit: R$ ${budget}
      Recipient Name: "${recipientName}"
      
      Please suggest 3 creative and thoughtful gift ideas suitable for this person within the budget.
      Assume the currency is BRL (Reais).
      Return the response in Portuguese (Brazil).
    `;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              idea: { type: Type.STRING, description: "Name of the gift item" },
              description: { type: Type.STRING, description: "Why this is a good gift" },
            },
            required: ["idea", "description"],
          },
        },
      },
    });

    const text = response.text;
    if (!text) return [];
    
    return JSON.parse(text);
  } catch (error) {
    console.error("Error fetching gift suggestions:", error);
    return [
      { idea: "Cartão Presente", description: "Uma opção segura e versátil." },
      { idea: "Chocolates Finos", description: "Um clássico que agrada a maioria." },
    ];
  }
};