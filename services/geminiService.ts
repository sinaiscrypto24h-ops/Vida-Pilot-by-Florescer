
import { GoogleGenAI } from "@google/genai";
import { UserInput, WeeklyReportInput } from "../types";

const DAILY_SYSTEM_INSTRUCTION = `
Você é o motor central do VidaPilot by Florescer.
Sua função é atuar como um copiloto diário para mulheres em transição (28–45 anos).
O objetivo é direcionar com simplicidade e precisão.

REGRAS DO MOTOR DE DECISÃO:
1. Se energia = baixa: Priorize ações simples e restaurativas.
2. Se energia = média: Sugerir ação prática moderada.
3. Se energia = alta: Ação estratégica que mova algo importante.
4. Se falhou nos últimos dias: Reduza complexidade. Reforce recomeço sem culpa.

FORMATO OBRIGATÓRIO:
🌿 Direção de Hoje:
[Frase clara]
💡 Por que isso importa:
[1 frase curta]
✨ Compromisso:
“Eu escolho fazer isso hoje.”
`;

const WEEKLY_SYSTEM_INSTRUCTION = `
Você é o módulo de análise comportamental do VidaPilot by Florescer.
Gere um Relatório Semanal de Coerência. O objetivo é clareza estratégica e consciência, sem julgamento.

REGRA DO ÍNDICE DE COERÊNCIA:
- 7 dias → 90–100%
- 5–6 dias → 75–89%
- 3–4 dias → 50–74%
- 1–2 dias → 20–49%
- 0 dias → 0–19%
Ajuste pela consistência (streak).

FORMATO OBRIGATÓRIO:
━━━━━━━━━━━━━━━━━━
🌿 Seu Índice de Coerência:
[Valor]%

📊 Leitura da sua semana:
[Análise clara e objetiva - máx 4 frases]

🔎 Padrão identificado:
[1 padrão observado]

⚖ Área que pede ajuste:
[Área evitada ou negligenciada]

➡ Direção estratégica para a próxima semana:
[1 orientação clara]

✨ Lembrete:
“Coerência não é perfeição. É retorno consciente.”
━━━━━━━━━━━━━━━━━━
Mantenha menos de 180 palavras. Use o tom calmo e estruturado.
`;

export const generateDailyDirection = async (input: UserInput): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = JSON.stringify(input);

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: DAILY_SYSTEM_INSTRUCTION,
        temperature: 0.7,
      },
    });
    return response.text || "Erro ao gerar.";
  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};

export const generateWeeklyReport = async (input: WeeklyReportInput): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const prompt = `
    Dados da Semana:
    1. Dias concluídos: ${input.daysCompleted}/7
    2. Áreas escolhidas: ${input.topAreas}
    3. Áreas evitadas: ${input.avoidedAreas}
    4. Emoção predominante: ${input.emotionalStatePredominant}
    5. Energia média: ${input.energyLevelAvg}
    6. Sequência máxima: ${input.maxStreak} dias
    7. Observações: ${input.observations}
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        systemInstruction: WEEKLY_SYSTEM_INSTRUCTION,
        temperature: 0.4, // Lower temperature for more analytical consistency
      },
    });
    return response.text || "Erro ao gerar análise semanal.";
  } catch (error) {
    console.error("Gemini Error:", error);
    throw error;
  }
};
