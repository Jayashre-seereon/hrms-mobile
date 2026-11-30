import { useState } from 'react';
import { Alert } from 'react-native';
import { AttachmentChips } from '@/features/finance/Attachments';
import { pickFiles } from '@/features/finance/files';
import { opt, Strong } from '@/features/finance/parts';
import { Button } from '@/ui/components';
import { Select } from '@/ui/kit';
import { Sheet } from '@/ui/Sheet';
import { addTaxDocument, FINANCIAL_YEARS, TAX_FORM_TYPES } from '@/web/features/payroll/data/tax-data';

/** "Upload a tax document" (web MyTaxView UploadDialog). Stays mounted so the form choice survives closing. */
export function TaxUploadSheet({ visible, onClose, empId, empName }) {
  const [form, setForm] = useState('Form 12BB');
  const [fy, setFy] = useState(FINANCIAL_YEARS[0]);
  const [file, setFile] = useState('');

  const upload = () => {
    addTaxDocument({
      empId,
      employee: empName,
      form,
      fy,
      quarter: 'Annual',
      fileName: file,
      grossSalary: '—',
      taxDeducted: '—',
      status: 'Uploaded',
      issuedOn: new Date().toISOString().slice(0, 10),
      source: 'Uploaded',
      by: empName,
      byId: empId,
    });
    Alert.alert('Proof of Investment', 'Document uploaded and sent to payroll');
    setFile('');
    onClose();
  };

  return (
    <Sheet
      visible={visible}
      title="Upload a tax document"
      hint="Submit your investment declaration or a supporting tax document to payroll."
      action="Upload"
      disabled={!file}
      onAction={upload}
      onClose={onClose}>
      <Select label="Form *" value={form} onChange={setForm} options={opt(TAX_FORM_TYPES)} />
      <Select label="Financial year *" value={fy} onChange={setFy} options={opt(FINANCIAL_YEARS)} />
      <Strong>Document *</Strong>
      {file ? <AttachmentChips names={[file]} context={`${form} · ${fy}`} /> : null}
      <Button
        title={file ? 'Choose another file' : 'Choose file'}
        variant="outline"
        onPress={async () => {
          const [name] = await pickFiles();
          if (name) setFile(name);
        }}
      />
    </Sheet>
  );
}
