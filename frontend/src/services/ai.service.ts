import { api } from './api';

interface ChatResponse {
  answer: string;
  cached: boolean;
}

export interface HistoryMessage {
  role: 'user' | 'assistant';
  text: string;
}

interface HistoryResponse {
  messages: HistoryMessage[];
}

export async function chat(message: string): Promise<ChatResponse> {
  const { data } = await api.post<ChatResponse>('/ai/chat', { message });
  return data;
}

export async function fetchHistory(): Promise<HistoryMessage[]> {
  const { data } = await api.get<HistoryResponse>('/ai/history');
  return data.messages;
}

export async function clearHistory(): Promise<void> {
  await api.delete('/ai/history');
}
