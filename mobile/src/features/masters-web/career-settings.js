/** Career-portal settings per company — same key and defaults as the web RecruitmentMastersWorkspace. */
import { createPersistentStore } from '@/web/lib/persist';

const DEFAULT_TEMPLATE = `Dear {{candidate_name}},

We are delighted to offer you the position of {{position}} in the {{department}} department at {{company_name}}.

Your annual compensation will be {{salary}}, along with a joining bonus of {{bonus}}.
Your expected date of joining is {{start_date}}. This offer is valid until {{expiry_date}}.

Benefits: {{benefits}}

Warm regards,
People Team`;

const DEFAULT_CAREER = {
  title: 'Careers at Seereon',
  footer: '© 2026 Seereon Consulting & IT Services. All rights reserved.',
  mission: 'Make people operations effortless for growing companies.',
  size: '501-1000',
  industry: 'Software & Technology',
  offerTemplate: DEFAULT_TEMPLATE,
};

const careerStore = createPersistentStore('seereon.recruitment.career-settings.v1', {});

export const useCareerSettings = (orgId) => ({ ...DEFAULT_CAREER, ...(careerStore.use()[orgId] ?? {}) });

export const saveCareerSettings = (orgId, patch) =>
  careerStore.set((p) => ({ ...p, [orgId]: { ...(p[orgId] ?? {}), ...patch } }));
