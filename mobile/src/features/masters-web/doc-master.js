/** Doc Master helpers written inline in the web DocMasterTab (ConfigHubTabs.jsx). */
import { File } from 'expo-file-system';
import { renderTemplate } from '@/web/features/organization/data/doc-master';

export const newTemplate = (type, styleId) => ({
  id: `TPL-${Date.now().toString(36).toUpperCase()}`,
  docType: !type || type === 'all' ? 'Offer Letter' : type,
  name: '',
  styleId,
  entity: 'All entities',
  subject: '',
  body: '',
  signatory: '',
  signatoryDesignation: '',
  version: 1,
  active: true,
  updatedOn: '',
  updatedBy: '',
});

export const newStyle = () => ({
  id: `STY-${Date.now().toString(36).toUpperCase()}`,
  name: '',
  headerStyle: 'Logo left',
  footerStyle: 'Address + CIN',
  watermark: '',
  font: 'Calibri',
  accent: '#0f766e',
  fontSize: 11,
  marginMm: 20,
  showSignatureBlock: true,
});

/** The web preview: the template rendered with sample values, as a printable PDF. */
export const previewTemplate = (t) =>
  renderTemplate(t, {
    candidate: 'Meera Raghavan',
    employee: 'Subham Das',
    employeeId: 'SRN-0006',
    position: 'Senior Software Engineer',
    department: 'Engineering',
    grade: 'G4',
    branch: 'Bhubaneswar HQ',
    entity: 'the Company',
    ctc: '18,00,000',
    monthlyGross: '1,26,000',
    basic: '60,000',
    hra: '24,000',
    joiningDate: '2026-10-01',
    expiryDate: '2026-09-25',
    date: new Date().toISOString().slice(0, 10),
    reportingManager: 'Subh Sahoo',
    lastWorkingDay: '2026-11-30',
    noticeDays: '60',
    amount: '1,50,000',
    emi: '12,500',
    tenure: '12',
    gratuity: '1,03,846',
    signatory: t.signatory,
    signatoryDesignation: t.signatoryDesignation,
  });

/** Text of a picked letter (web FileReader.readAsText). A binary PDF that is not valid text is read byte by byte. */
export async function readLetter(asset) {
  if (asset.file) return asset.file.text(); // Expo web preview
  const file = new File(asset.uri);
  try {
    return await file.text();
  } catch {
    const bytes = await file.bytes();
    let out = '';
    for (let i = 0; i < bytes.length; i += 8192) out += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return out;
  }
}
