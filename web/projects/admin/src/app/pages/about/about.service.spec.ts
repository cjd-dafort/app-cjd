import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AboutAdmin, AboutInput } from './about.models';
import { AboutService } from './about.service';

const ABOUT: AboutAdmin = {
  version: 2,
  title: { fr: 'T', ar: null },
  presentation: { fr: null, ar: null },
  vision: { fr: null, ar: null },
  actionArea: { fr: null, ar: null },
  missions: [{ label: { fr: 'M', ar: null } }],
  missingArabicFields: 2,
  updatedBy: null,
  updatedAt: null,
};

describe('AboutService', () => {
  it('lit puis enregistre /api/admin/about', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const service = TestBed.inject(AboutService);

    const read = service.read();
    http.expectOne({ method: 'GET', url: '/api/admin/about' }).flush(ABOUT);
    expect((await read).version).toBe(2);

    const input: AboutInput = {
      version: 2,
      title: { fr: 'T', ar: '' },
      presentation: { fr: '', ar: '' },
      vision: { fr: '', ar: '' },
      actionArea: { fr: '', ar: '' },
      missions: [{ label: { fr: 'M', ar: '' } }],
    };
    const save = service.save(input);
    const request = http.expectOne({ method: 'PUT', url: '/api/admin/about' });
    expect(request.request.body).toEqual(input);
    request.flush({ ...ABOUT, version: 3 });
    expect((await save).version).toBe(3);
    http.verify();
  });
});
