import {
  Runbook,
  RunbookListResponse,
  ChatMessage,
  Conversation,
  IngestionPreviewResponse,
  IngestionJob,
} from '../types';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export const api = {
  async checkHealth() {
    const res = await fetch(`${API_BASE}/health`);
    if (!res.ok) throw new Error('Health check failed');
    return res.json();
  },

  async getRunbooks(params?: {
    q?: string;
    ticket_type?: string;
    category?: string;
    product_area?: string;
    component?: string;
    skip?: number;
    limit?: number;
  }): Promise<RunbookListResponse> {
    const searchParams = new URLSearchParams();
    if (params?.q) searchParams.set('q', params.q);
    if (params?.ticket_type && params.ticket_type !== 'All') searchParams.set('ticket_type', params.ticket_type);
    if (params?.category && params.category !== 'All') searchParams.set('category', params.category);
    if (params?.product_area && params.product_area !== 'All') searchParams.set('product_area', params.product_area);
    if (params?.component && params.component !== 'All') searchParams.set('component', params.component);
    if (params?.skip) searchParams.set('skip', params.skip.toString());
    if (params?.limit) searchParams.set('limit', params.limit.toString());

    const res = await fetch(`${API_BASE}/runbooks?${searchParams.toString()}`);
    if (!res.ok) throw new Error('Failed to load runbooks');
    return res.json();
  },

  async getRunbookById(id: string): Promise<Runbook> {
    const res = await fetch(`${API_BASE}/runbooks/${id}`);
    if (!res.ok) throw new Error('Failed to load runbook detail');
    return res.json();
  },

  async createRunbook(payload: {
    title: string;
    description?: string;
    category?: string;
    product_area?: string;
    components?: string;
    form_type?: string;
    ticket_type?: string;
    source_url?: string;
    steps: Array<{
      step_number: number;
      step_title?: string;
      command?: string;
      instruction?: string;
      warning?: string;
      notes?: string;
    }>;
  }): Promise<Runbook> {
    const res = await fetch(`${API_BASE}/runbooks`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to create runbook' }));
      throw new Error(err.detail || 'Failed to create runbook');
    }
    return res.json();
  },

  async updateRunbook(
    id: string,
    payload: {
      title?: string;
      description?: string;
      category?: string;
      product_area?: string;
      components?: string;
      form_type?: string;
      ticket_type?: string;
      source_url?: string;
      objective?: string;
      prerequisites?: string;
      verification_steps?: string;
      safety_notes?: string;
      rollback?: string;
      optional_notes?: string;
      related_runbooks?: string;
      steps?: Array<{
        step_number: number;
        step_title?: string;
        command?: string;
        instruction?: string;
        warning?: string;
        notes?: string;
        expected_output?: string;
        if_unexpected?: string;
      }>;
    }
  ): Promise<Runbook> {
    const res = await fetch(`${API_BASE}/runbooks/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to update runbook' }));
      throw new Error(err.detail || 'Failed to update runbook');
    }
    return res.json();
  },

  /** Confirms a reviewer key before it is used (sign-in). Resolves true when the server accepts it. */
  async checkReviewerKey(key: string): Promise<boolean> {
    const res = await fetch(`${API_BASE}/reviewer/check`, { headers: { 'X-Admin-Key': key } });
    return res.ok;
  },

  /** Ticks or unticks a runbook's verification. Needs the reviewer key; the server records who and when. */
  async setVerification(id: string, verified: boolean, reviewer: string, key: string): Promise<Runbook> {
    const res = await fetch(`${API_BASE}/runbooks/${id}/verification`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': key },
      body: JSON.stringify({ verified, reviewer }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Failed to update verification' }));
      const e = new Error(err.detail || 'Failed to update verification') as Error & { status?: number };
      e.status = res.status;
      throw e;
    }
    return res.json();
  },

  async deleteRunbook(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/runbooks/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete runbook');
  },

  async syncNotionCSV(file: File): Promise<{
    success: boolean;
    message: string;
    records_created: number;
    records_updated: number;
    records_skipped: number;
    total_runbooks: number;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetch(`${API_BASE}/runbooks/sync-notion`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Notion sync failed' }));
      throw new Error(err.detail || 'Notion sync failed');
    }
    return res.json();
  },

  async sendChatMessage(payload: {
    query: string;
    conversation_id?: string;
    ticket_context?: Record<string, any>;
  }): Promise<ChatMessage> {
    const res = await fetch(`${API_BASE}/assistant/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Request failed' }));
      throw new Error(err.detail || 'Assistant request failed');
    }
    const data = await res.json();
    return {
      id: data.message_id,
      role: 'assistant',
      content: data.content,
      retrieval_mode: data.retrieval_mode,
      confidence: data.confidence,
      sources: data.sources,
      steps: data.steps,
      commands: data.commands,
      warnings: data.warnings,
      suggested_followups: data.suggested_followups,
      created_at: data.created_at,
    };
  },

  async getConversations(): Promise<Conversation[]> {
    const res = await fetch(`${API_BASE}/conversations`);
    if (!res.ok) throw new Error('Failed to load conversations');
    return res.json();
  },

  async getConversationDetails(id: string): Promise<{ id: string; title: string; messages: any[] }> {
    const res = await fetch(`${API_BASE}/conversations/${id}`);
    if (!res.ok) throw new Error('Failed to load conversation details');
    return res.json();
  },

  async deleteConversation(id: string): Promise<void> {
    const res = await fetch(`${API_BASE}/conversations/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error('Failed to delete conversation');
  },

  async previewIngestion(formData: FormData): Promise<IngestionPreviewResponse> {
    const res = await fetch(`${API_BASE}/ingestion/preview`, {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Preview failed' }));
      throw new Error(err.detail || 'Preview failed');
    }
    return res.json();
  },

  async commitIngestion(formData: FormData, adminKey?: string): Promise<any> {
    const headers: Record<string, string> = {};
    if (adminKey) {
      headers['x-admin-key'] = adminKey;
    }
    const res = await fetch(`${API_BASE}/ingestion/import`, {
      method: 'POST',
      headers,
      body: formData,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: 'Import failed' }));
      throw new Error(err.detail || 'Import failed');
    }
    return res.json();
  },

  async getIngestionJobs(): Promise<{ total: number; jobs: IngestionJob[] }> {
    const res = await fetch(`${API_BASE}/ingestion/jobs`);
    if (!res.ok) throw new Error('Failed to load ingestion history');
    return res.json();
  },

  async getLLMProviders(): Promise<{
    active: { provider: string; model: string; label: string; description: string };
    available_options: Array<{ id: string; name: string; tier: string; requires_key: boolean; description: string }>;
  }> {
    const res = await fetch(`${API_BASE}/assistant/providers`);
    if (!res.ok) throw new Error('Failed to load LLM providers');
    return res.json();
  },

  async updateLLMSettings(payload: {
    provider?: string;
    gemini_api_key?: string;
    gemini_model?: string;
    groq_api_key?: string;
    groq_model?: string;
    ollama_base_url?: string;
    ollama_model?: string;
  }): Promise<{ success: boolean; active_provider: any }> {
    const res = await fetch(`${API_BASE}/assistant/settings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error('Failed to update LLM settings');
    return res.json();
  },
};
