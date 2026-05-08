import { api } from './api';

interface ChatResponse {
  answer: string;
  cached: boolean;
}

export async function chat(message: string): Promise<ChatResponse> {
  const { data } = await api.post<ChatResponse>('/ai/chat', { message });
  return data;
}
