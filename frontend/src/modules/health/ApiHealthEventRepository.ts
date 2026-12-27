import { ClientError } from '../../shared/errors/ClientError';
import { ensureResponseOk, fetchResponse } from '../../shared/api/response';
import { AuthService } from '../auth/infra/AuthService.js';
import type { HealthDocument, HealthEvent, HealthEventDraft, HealthShare, HealthSummaryOptions } from './HealthEvent.js';
import { API_BASE_URL } from '../../shared/api/apiConfig.js';

const apiUrl = API_BASE_URL;

async function parseResponse<T>(response: Response): Promise<T> {
  await ensureResponseOk(response);
  return response.json() as Promise<T>;
}

export class ApiHealthEventRepository {
  private summaryBody({ sections, periodFrom, periodTo }: HealthSummaryOptions) {
    return { sections, periodFrom: periodFrom ? `${periodFrom}T00:00:00.000Z` : null, periodTo: periodTo ? `${periodTo}T23:59:59.999Z` : null };
  }
  async list(petId: number): Promise<HealthEvent[]> {
    return parseResponse(await fetchResponse(`${apiUrl}/pets/${petId}/health-events`, {
      headers: AuthService.getAuthHeaders(),
    }));
  }

  async create(petId: number, draft: HealthEventDraft): Promise<HealthEvent> {
    return parseResponse(await fetchResponse(`${apiUrl}/pets/${petId}/health-events`, {
      method: 'POST',
      headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    }));
  }

  async update(id: number, draft: HealthEventDraft): Promise<HealthEvent> {
    return parseResponse(await fetchResponse(`${apiUrl}/health-events/${id}`, {
      method: 'PUT',
      headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(draft),
    }));
  }

  async delete(id: number): Promise<void> {
    const response = await fetchResponse(`${apiUrl}/health-events/${id}`, {
      method: 'DELETE',
      headers: AuthService.getAuthHeaders(),
    });
    await ensureResponseOk(response);
  }

  async uploadDocument(petId: number, healthEventId: number, file: File): Promise<HealthDocument> {
    const contentBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new ClientError('READ_FILE_FAILED'));
      reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
      reader.readAsDataURL(file);
    });
    return parseResponse(await fetchResponse(`${apiUrl}/pets/${petId}/health-documents`, {
      method: 'POST',
      headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ healthEventId, fileName: file.name, mimeType: file.type, contentBase64 }),
    }));
  }

  async downloadDocument(document: HealthDocument): Promise<void> {
    const response = await fetchResponse(`${apiUrl}/health-documents/${document.id}`, { headers: AuthService.getAuthHeaders() });
    await ensureResponseOk(response);
    const url = URL.createObjectURL(await response.blob());
    const anchor = window.document.createElement('a');
    anchor.href = url; anchor.download = document.fileName; anchor.click();
    URL.revokeObjectURL(url);
  }

  async deleteDocument(id: number): Promise<void> {
    const response = await fetchResponse(`${apiUrl}/health-documents/${id}`, { method: 'DELETE', headers: AuthService.getAuthHeaders() });
    await ensureResponseOk(response);
  }

  private async summaryResponse(petId: number, options: HealthSummaryOptions) {
    const response = await fetchResponse(`${apiUrl}/pets/${petId}/health-export`, {
      method: 'POST',
      headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(this.summaryBody(options)),
    });
    await ensureResponseOk(response);
    return response;
  }

  async previewSummary(petId: number, options: HealthSummaryOptions): Promise<string> {
    return (await this.summaryResponse(petId, options)).text();
  }

  async exportSummary(petId: number, options: HealthSummaryOptions): Promise<void> {
    const response = await this.summaryResponse(petId, options);
    const url = URL.createObjectURL(await response.blob());
    const anchor = window.document.createElement('a');
    anchor.href = url; anchor.download = `cartilla-${petId}.html`; anchor.click(); URL.revokeObjectURL(url);
  }

  async createShare(petId: number, options: HealthSummaryOptions): Promise<HealthShare & { token: string }> {
    return parseResponse(await fetchResponse(`${apiUrl}/pets/${petId}/health-shares`, {
      method: 'POST',
      headers: { ...AuthService.getAuthHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...this.summaryBody(options), expiresInHours: 24 }),
    }));
  }

  async listShares(petId: number): Promise<HealthShare[]> {
    return parseResponse(await fetchResponse(`${apiUrl}/pets/${petId}/health-shares`, { headers: AuthService.getAuthHeaders() }));
  }

  async revokeShare(id: number): Promise<void> {
    const response = await fetchResponse(`${apiUrl}/health-shares/${id}`, { method: 'DELETE', headers: AuthService.getAuthHeaders() });
    await ensureResponseOk(response);
  }
}
