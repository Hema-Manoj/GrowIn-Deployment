export type ThreadQuestion = {
  id: string;
  threadId: string;
  question: string;
  aiAnswer: string;
  pioneerAnswer: string;
  confidence: number;
  status: QuestionStatus;
  createdAt: string;
  updatedAt: string;
  escalatedAt: string | null;
  pioneer: {
    name: string;
    role: string;
    avatar: string;
    responseTime: string;
  };
  is_own?: boolean;
  asker?: {
    id: string;
    name: string;
    avatar_url: string | null;
  };
  pioneerAnsweredAt?: string | null;
}
export type QuestionStatus = "pending" | "answered" | "escalated" | "ai_answered" | "closed";
export type AskQuestionInput = {
  threadId: string;
  question: string;
}
export type EscalateQuestionInput = {
  questionId: string;
  threadId: string;
}
export function getQuestionBadgeClass(status: QuestionStatus): string {
  switch (status) {
    case "pending":
      return "bg-slate-100 text-slate-700 border border-slate-200";
    case "ai_answered":
      return "bg-teal-50 text-teal-700 border border-teal-200";
    case "escalated":
      return "bg-amber-50 text-amber-800 border border-amber-200";
    case "answered":
      return "bg-green-50 text-green-700 border border-green-200";
    case "closed":
      return "bg-gray-100 text-gray-500 border border-gray-200";
    default:
      return "bg-slate-100 text-slate-600 border border-slate-200";
  }
}

export function getQuestionBadgeLabel(status: QuestionStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "ai_answered":
      return "AI Answered";
    case "escalated":
      return "Escalated";
    case "answered":
      return "Pioneer Answered";
    case "closed":
      return "Closed";
    default:
      return status;
  }
}
