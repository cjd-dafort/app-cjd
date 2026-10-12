import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ContactFormService, MessageInput, classify } from './contact-form.service';

const INPUT: MessageInput = {
  name: 'Mariem S.',
  contact: 'mariem@exemple.test',
  profile: 'DONOR',
  text: 'Un message de plus de dix caractères',
  language: 'ar',
};

describe('ContactFormService', () => {
  let http: HttpTestingController;
  let service: ContactFormService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    service = TestBed.inject(ContactFormService);
  });

  it('envoie le message en JSON vers l’API publique', () => {
    let result: unknown;
    service.send(INPUT).subscribe((r) => (result = r));
    const call = http.expectOne('/api/public/messages');
    expect(call.request.method).toBe('POST');
    expect(call.request.body).toEqual(INPUT);
    call.flush({ received: true }, { status: 201, statusText: 'Created' });
    expect(result).toEqual({ kind: 'sent' });
  });

  it('rend les champs refusés par l’API (422)', () => {
    let result: unknown;
    service.send(INPUT).subscribe((r) => (result = r));
    http.expectOne('/api/public/messages').flush(
      {
        errors: [
          { field: 'contact', message: 'x' },
          { field: 'text', message: 'y' },
        ],
      },
      { status: 422, statusText: 'Unprocessable' },
    );
    expect(result).toEqual({ kind: 'invalid', fields: ['contact', 'text'] });
  });

  it('classe une panne réseau ou serveur comme un échec d’envoi', () => {
    expect(classify(new HttpErrorResponse({ status: 0 }))).toEqual({ kind: 'failed' });
    expect(classify(new HttpErrorResponse({ status: 500 }))).toEqual({ kind: 'failed' });
    expect(classify(new HttpErrorResponse({ status: 429 }))).toEqual({ kind: 'failed' });
    expect(classify(new HttpErrorResponse({ status: 422, error: {} }))).toEqual({ kind: 'failed' });
  });
});
